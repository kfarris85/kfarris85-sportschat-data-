import {leagues} from './leagues.mjs';
import {easternDay} from './calendar.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('simultaneous observers and a restart cannot double dispatch before Actions catches up',
 {skip:process.platform!=='linux'},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sc-dispatch-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  // Keep the real gh and all credentials out of this test.
  symlinkSync('/usr/bin/flock',join(dir,'flock'));
  writeFileSync(join(dir,'gh'),`#!/bin/sh
case "$*" in
  *latest.json*)
    if [ -f "$TMPDIR/published" ]; then echo "$FRESH"; exit 0; fi
    echo '{"generatedAt":"2026-01-01T12:00:00Z","feeds":[]}' ;;
  *runs*)
    if [ -n "$FRESH" ]; then : > "$TMPDIR/published"; fi
    echo "$RUNS" ;;
  "workflow run "*) echo sent >> "$TMPDIR/dispatches"; if [ "$FAIL" = 1 ]; then exit 124; fi; /bin/sleep 0.3 ;;
  *) exit 1 ;;
esac
`,{mode:0o700});
  const run=(runs=[],fail="0",args=[],fresh="")=>promisify(execFile)(process.execPath,['watchdog.mjs',...args],{
    env:{TMPDIR:dir,PATH:dir,FAIL:fail,FRESH:fresh,RUNS:JSON.stringify({workflow_runs:runs})},timeout:5000
  });
  // A scheduled run publishes between the first stale read and dispatch.
  const generatedAt=new Date().toISOString();
  const fresh=JSON.stringify({schemaVersion:1,generatedAt,feeds:Object.keys(leagues).map(league=>({
    league,ok:true,day:easternDay(new Date(generatedAt)),observedAt:generatedAt,events:[]
  }))});
  const result=await run([],'0',['--supervised'],fresh);
  assert.ok(result.stdout.includes(generatedAt));
  assert.equal(existsSync(join(dir,'dispatches')),false);
  rmSync(join(dir,'published'));
  await assert.rejects(run([],'0',[],'invalid-json'));
  assert.equal(existsSync(join(dir,'dispatches')),false);
  rmSync(join(dir,'published'));
  await run([{status:'in_progress'}]);
  await run([{status:'completed',created_at:new Date().toISOString()}]);
  assert.equal(existsSync(join(dir,'dispatches')),false);
  await Promise.all([run(),run()]);
  await run();
  const sent=()=>readFileSync(join(dir,'dispatches'),'utf8');
  assert.equal(sent(),'sent\n');
  const lock=join(dir,'sc-collector-dispatch.lock');
  writeFileSync(lock,String(Date.now()-241000));
  await run();
  await run();
  assert.equal(sent(),'sent\nsent\n');
  writeFileSync(lock,String(Date.now()-241000));
  await assert.rejects(run([],'1'));
  await assert.rejects(run([],'0',['--supervised']),{code:75});
  assert.equal(sent(),'sent\nsent\nsent\n');
});
