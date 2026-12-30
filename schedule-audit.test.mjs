import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeSchedule} from './schedule-audit.mjs';

const now=86400000;
const iso=t=>new Date(t).toISOString();
const run=(id,t)=>({id,event:'schedule',created_at:iso(t),run_started_at:iso(t+2000),
  updated_at:iso(t+17000),status:'completed',conclusion:'success'});
const page=(total_count,...workflow_runs)=>({total_count,workflow_runs});

test('schedule gaps include both window edges and distinguish pending and failed attempts',()=>{
  const pending={...run(3,now-10000),status:'queued',run_started_at:null,conclusion:null};
  const failed={...run(2,3600000),conclusion:'failure'};
  const result=summarizeSchedule([page(3,pending,failed),page(3,run(1,1800000))],now);
  assert.equal(result.longestCreationGapSeconds,82790);
  assert.equal(result.gapsOver30Minutes,1);
  assert.deepEqual(result.attempts.map(r=>[r.result,r.startDelaySeconds,r.elapsedSeconds]),
    [['success',2,17],['failure',2,17],['queued',null,null]]);
});
test('no scheduled attempts differs from missing or duplicated pages',()=>{
  assert.equal(summarizeSchedule([page(0)],now).longestCreationGapSeconds,86400);
  assert.throws(()=>summarizeSchedule([],now));
  assert.throws(()=>summarizeSchedule([page(2,run(1,10)),page(2,run(1,10))],now));
  assert.throws(()=>summarizeSchedule([page(1,{...run(1,10),event:'workflow_dispatch'})],now));
});
