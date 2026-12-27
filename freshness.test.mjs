import test from 'node:test';
import assert from 'node:assert/strict';
import {due,responseTime} from './freshness.mjs';
const epoch=new Date(0).toISOString();
test('watchdog handles boundary and retained feeds',()=>{
 const s={generatedAt:epoch,feeds:[{ok:true,observedAt:epoch}]};
 assert.equal(due(s,1199999),false);
 assert.equal(due(s,1200000),true);
 s.feeds[0].retained=true;
 assert.equal(due(s,0),true);
 assert.equal(due({},0),true);
});
test('HTTP response provenance is optional and stale responses fail',()=>{
 const h=new Headers({date:new Date(0).toUTCString()});
 assert.equal(responseTime(h,10000),epoch);
 assert.throws(()=>responseTime(h,1800001));
 assert.equal(responseTime(new Headers()),null);
});
test('one fresh league cannot mask a failed or retained league',()=>{
 const good={ok:true,observedAt:epoch};
 for(const bad of [{ok:false},{...good,retained:true},{...good,observedAt:'invalid'},null]){
   assert.equal(due({generatedAt:epoch,feeds:[good,bad]},0),true);
 }
});
test('a new retrieval cannot reset the age of a cached response',()=>{
 const now=1200000, recent=new Date(now).toISOString();
 const feed={ok:true,observedAt:recent,responseAt:epoch};
 const snapshot={generatedAt:recent,feeds:[feed]};
 assert.equal(due(snapshot,now),true);
 feed.responseAt=null;
 assert.equal(due(snapshot,now),false);
 feed.responseAt='invalid';
 assert.equal(due(snapshot,now),true);
});
