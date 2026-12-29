import test from 'node:test';
import assert from 'node:assert/strict';
import {due,responseTime} from './freshness.mjs';
import {leagues} from './provider.mjs';
import {easternDay} from './calendar.mjs';
function complete(generatedAt=epoch){
 return {schemaVersion:1,generatedAt,feeds:Object.keys(leagues).map(league=>({
   league,day:easternDay(new Date(generatedAt)),ok:true,observedAt:generatedAt,events:[]
 }))};
}
const epoch=new Date(0).toISOString();
test('watchdog handles boundary and retained feeds',()=>{
 const s=complete();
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
 const s=complete(), good=s.feeds[0];
 for(const bad of [{...good,ok:false},{...good,retained:true},{...good,observedAt:'invalid'},null]){
   s.feeds[0]=bad;
   assert.equal(due(s,0),true);
 }
});
test('a new retrieval cannot reset the age of a cached response',()=>{
 const now=1200000, recent=new Date(now).toISOString();
 const snapshot=complete(recent),feed=snapshot.feeds[0];
 feed.responseAt=epoch;
 assert.equal(due(snapshot,now),true);
 feed.responseAt=null;
 assert.equal(due(snapshot,now),false);
 feed.responseAt='invalid';
 assert.equal(due(snapshot,now),true);
});

test('freshness requires one dated result per configured league, even on quiet days',()=>{
 const s=complete();
 assert.equal(due(s,0),false);
 const [first,...rest]=s.feeds;
 for(const feeds of [rest,[...rest,rest[0]],[...rest,first,first],
   [...rest,{...first,league:'OTHER'}],[...rest,{...first,day:undefined}],
   [...rest,{...first,events:null}],[...rest,{...first,ok:'false'}]]){
   assert.equal(due({...s,feeds},0),true);
 }
 assert.equal(due({...s,schemaVersion:2},0),true);
 assert.equal(due({...s,generatedAt:[epoch]},0),true);
 assert.equal(due({...s,feeds:s.feeds.slice().reverse()},0),false);
});
