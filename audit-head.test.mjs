import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyMain} from './audit-head.mjs';

test('online audit rejects stale, changing or unverifiable remote main',()=>{
  const head='a'.repeat(40);
  let remote=head;
  const git=(...args)=>{
    assert.deepEqual(args,['ls-remote','--exit-code','origin','refs/heads/main']);
    return remote+'\trefs/heads/main\n';
  };
  verifyMain(git,head);
  remote='b'.repeat(40);
  assert.throws(()=>verifyMain(git,head),/Fetch origin main/);
  assert.throws(()=>verifyMain(()=>'',head),/Fetch origin main/);
  assert.throws(()=>verifyMain(()=>{throw Error('offline')},head),/offline/);
});
