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
  *latest.json*) echo '{"generatedAt":"2026-01-01T12:00:00Z","feeds":[]}' ;;
  *runs*) echo "$RUNS" ;;
  "workflow run "*) echo sent >> "$TMPDIR/dispatches"; if [ "$FAIL" = 1 ]; then exit 124; fi; /bin/sleep 0.3 ;;
  *) exit 1 ;;
esac
`,{mode:0o700});
  const run=(runs=[],fail="0",args=[])=>promisify(execFile)(process.execPath,['watchdog.mjs',...args],{
    env:{TMPDIR:dir,PATH:dir,FAIL:fail,RUNS:JSON.stringify({workflow_runs:runs})},timeout:5000
  });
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
