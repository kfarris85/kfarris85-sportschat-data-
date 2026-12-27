import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,sourceAge} from './cadence.mjs';
const m=60000;
test('30 minutes inclusive and current open gap counted',()=>{
 assert.equal(measure([30*m,0],60*m,1).pass,true);
 assert.equal(measure([30*m,0],60*m+1,1).pass,false);
});
test('missing history and reversed publication fail closed',()=>{
 assert.equal(measure([50*m,30*m],60*m,1).covered,false);
 assert.throws(()=>measure([1,2],60*m,1));
});
test('late collection does not erase earlier gaps',()=>{
 const result=measure([59*m,52*m,10*m,0],60*m,1);
 assert.equal(result.maxSeconds,2520);
 assert.equal(result.breaches.length,1);
});
test('response age includes delivery lag and retained publications cannot reset it',()=>{
 const history=Array.from({length:73},(_,i)=>({
   published:-20*i*m,feeds:[{league:'NBA',ok:true,observedAt:new Date(-20*i*m).toISOString()}]
 }));
 const age=()=>sourceAge(history,'NBA',0);
 assert.deepEqual(age(),{pass:true,maxSeconds:1200,retrievalOnly:73});
 history[1].feeds[0].responseAt=new Date(-30*m).toISOString();
 assert.equal(age().pass,true);
 history[1].feeds[0].responseAt=new Date(-30*m-1).toISOString();
 assert.equal(age().pass,false);
 history[1].feeds[0].retained=true;
 assert.equal(age().maxSeconds,2400);
 assert.equal(sourceAge([], 'NBA',0).pass,false);
});
