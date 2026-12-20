import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSnapshot} from './snapshot.mjs';
const fail={status:'rejected'}, good={status:'fulfilled',value:{league:'NBA',events:[]}};
const old={schemaVersion:1,feeds:[{league:'NFL',observedAt:new Date(0).toISOString(),events:[],ok:true}]};
test('partial outage preserves timestamp for less than one day',()=>{
 const run=t=>buildSnapshot([fail,good],['NFL','NBA'],old,new Date(t)).feeds;
 assert.deepEqual(run(100)[0],{...old.feeds[0],retained:true,error:'Refresh failed'});
 assert.equal(run(86400000)[0].ok,false);
 assert.equal(run(100)[1].ok,true);
});
test('complete outage blocks publication',()=>assert.throws(()=>buildSnapshot([fail],['NFL'],old)));
