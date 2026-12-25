import test from 'node:test';
import assert from 'node:assert/strict';
import {measure} from './cadence.mjs';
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
