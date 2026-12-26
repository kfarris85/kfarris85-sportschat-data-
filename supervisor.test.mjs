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
