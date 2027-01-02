import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,copyFileSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

test('only one successor waits and checks after trial releases lock',{skip:process.platform!=='linux'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sc-handoff-'));
 const config={cwd:dir,env:{...process.env,TMPDIR:dir},detached:true};
 const children=[];
 t.after(()=>{
   for(const child of children)try{process.kill(-child.pid,'SIGTERM')}catch{}
   rmSync(dir,{recursive:true,force:true});
 });
 copyFileSync('watch.sh',join(dir,'watch.sh'));
 writeFileSync(join(dir,'watchdog.mjs'),"import {appendFileSync} from 'node:fs'; appendFileSync('checks','x')");
 const trial=spawn('flock',['sc-watch25.lock','bash','-c','echo ready; read line'],config);
 children.push(trial);
 await once(trial.stdout,'data',{signal:AbortSignal.timeout(5000)});
 const next=spawn('bash',['watch.sh'],config);
 children.push(next);
 await once(next.stdout,'data',{signal:AbortSignal.timeout(5000)});
 const duplicate=spawnSync('bash',['watch.sh'],{...config,timeout:3000});
 assert.equal(duplicate.status,0);
 assert.match(duplicate.stdout.toString(),/already present/);
 const checks=join(dir,'checks');
 assert.equal(existsSync(checks),false);
 trial.stdin.end('release\n');
 for(let i=0;i<100&&!existsSync(checks);i++)await delay(50);
 assert.equal(readFileSync(checks,'utf8'),'x');
});

test('startup restores a missing observer, preserves one owner and flags a failed check',
 {skip:process.platform!=='linux'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sc-recover-'));
 const config={cwd:dir,env:{...process.env,TMPDIR:dir},encoding:'utf8',timeout:6000};
 const ensure=()=>spawnSync('bash',['ensure-watch.sh'],config);
 const log=join(dir,'sc-watch-supervisor.log');
 const pidFile=join(dir,'owner');
 t.after(()=>{
   if(existsSync(pidFile)){
     const pid=Number(readFileSync(pidFile,'utf8'));
     assert.ok(pid>1); try{process.kill(-pid,'SIGTERM')}catch{}
   }
   rmSync(dir,{recursive:true,force:true});
 });
 for(const file of ['watch.sh','ensure-watch.sh'])copyFileSync(file,join(dir,file));
 writeFileSync(join(dir,'watchdog.mjs'),`
  import {appendFileSync} from 'node:fs';
  appendFileSync('checks','x');
  console.log('Last publication fixture');
 `);
 // timeout is the Node parent. Record the session leader from the test shell.
 writeFileSync(join(dir,'watch.sh'),readFileSync('watch.sh','utf8').replace('while true; do',()=>'echo $$ > owner\nwhile true; do'));
 const first=ensure();
 assert.equal(first.status,0,first.stderr);
 assert.equal(ensure().status,0);
 writeFileSync(log,'Observation failed, retrying next cycle\n');
 assert.equal(ensure().status,1);
 assert.equal(readFileSync(join(dir,'checks'),'utf8'),'x');
});

test('failed checks and pending publication retry before the next five-minute slot',
 {skip:process.platform!=='linux'},t=>{
 const dir=mkdtempSync(join(tmpdir(),'sc-delay-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 copyFileSync('watch.sh',join(dir,'watch.sh'));
 // Simulate a stalled check without starting Node or contacting GitHub.
 writeFileSync(join(dir,'timeout'),'#!/bin/sh\nexit "$RESULT"\n',{mode:0o700});
 writeFileSync(join(dir,'sleep'),'#!/bin/sh\necho "sleep $1"\nexit 42\n',{mode:0o700});
 for(const result of [124,1,75,0]){
  const run=spawnSync('bash',['watch.sh'],{cwd:dir,timeout:4000,encoding:'utf8',
    env:{PATH:dir+':/usr/bin:/bin',TMPDIR:dir,RESULT:String(result)}});
  assert.equal(run.status,42,run.stderr);
  assert.match(run.stdout,result===0?/sleep (299|300)/:/sleep 60/);
  assert.equal(run.stderr.includes('Observation failed'),result===124||result===1);
 }
});

for(const active of [false,true])test(active?
 'an in-flight check keeps both locks after its supervisor dies':
 'a sleeping child cannot impersonate a crashed supervisor',
 {skip:process.platform!=='linux'},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sc-orphan-'));
 copyFileSync('watch.sh',join(dir,'watch.sh'));
 writeFileSync(join(dir,'timeout'),'#!/bin/sh\nexit 0\n',{mode:0o700});
 writeFileSync(join(dir,active?'timeout':'sleep'),'#!/bin/sh\necho $$ > sleeper\nexec /bin/sleep 30\n',{mode:0o700});
 const owner=spawn('bash',['watch.sh'],{cwd:dir,detached:true,stdio:'ignore',
   env:{TMPDIR:dir,PATH:dir+':/usr/bin:/bin'}});
 t.after(()=>{
   try{process.kill(-owner.pid,'SIGTERM')}catch{}
   rmSync(dir,{recursive:true,force:true});
 });
 const sleeper=join(dir,'sleeper');
 for(let i=0;i<100&&!existsSync(sleeper);i++)await delay(30);
 const pid=Number(readFileSync(sleeper,'utf8'));
 assert.ok(pid>1);
 const check=name=>spawnSync('flock',['-n',join(dir,name),'true']).status;
 const locks=['sc-watch-supervisor.lock','sc-watch25.lock'];
 assert.deepEqual(locks.map(check),[1,1]);
 const exited=once(owner,'exit');
 owner.kill('SIGKILL');
 await exited;
 process.kill(pid,0); // Child is still alive during the lock probes.
 assert.deepEqual(locks.map(check),active?[1,1]:[0,0]);
});

test('a check ignoring TERM cannot pin both locks past the kill deadline',
 {skip:process.platform!=='linux'},t=>{
 const dir=mkdtempSync(join(tmpdir(),'sc-deadline-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 // Compress only the two deadlines. Use real GNU timeout and a stubborn child.
 const script=readFileSync('watch.sh','utf8')
   .replace('120 node','0.3 node').replace('--kill-after=5','--kill-after=0.2');
 writeFileSync(join(dir,'watch.sh'),script);
 writeFileSync(join(dir,'node'),"#!/bin/sh\ntrap '' TERM\necho ready\n/bin/sleep 2\necho escaped\n",{mode:0o700});
 writeFileSync(join(dir,'sleep'),'#!/bin/sh\necho "retry $1"\nexit 42\n',{mode:0o700});
 const run=spawnSync('bash',['watch.sh'],{cwd:dir,timeout:4500,encoding:'utf8',
   env:{PATH:dir+':/usr/bin:/bin',TMPDIR:dir}});
 assert.equal(run.status,42,run.stderr);
 assert.match(run.stdout,/ready/);
 assert.doesNotMatch(run.stdout,/escaped/);
 assert.match(run.stdout,/retry 60/);
 for(const lock of ['sc-watch-supervisor.lock','sc-watch25.lock'])
   assert.equal(spawnSync('flock',['-n',join(dir,lock),'true']).status,0);
});
