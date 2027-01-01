import {easternDay} from './calendar.mjs';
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
   published:-20*i*m,feeds:[{league:'NBA',ok:true,events:[],day:easternDay(-20*i*m),observedAt:new Date(-20*i*m).toISOString()}]
 }));
 const age=()=>sourceAge(history,'NBA',0);
 assert.deepEqual(age(),{pass:true,maxSeconds:1200,retrievalOnly:73,currentAgeSeconds:0,overdueSeconds:0});
 history[1].feeds[0].responseAt=new Date(-30*m).toISOString();
 assert.equal(age().pass,true);
 history[1].feeds[0].responseAt=new Date(-30*m-1).toISOString();
 assert.equal(age().pass,false);
 history[1].feeds[0].retained=true;
 assert.equal(age().maxSeconds,2400);
 assert.equal(sourceAge([], 'NBA',0).pass,false);
});

test('overdue duration clips crossing intervals and includes the open interval',()=>{
 const result=measure([20*m,-60*m],60*m,1);
 assert.equal(result.overdueSeconds,30*60); // 0–20 and 50–60
 assert.equal(result.currentAgeSeconds,40*60);
 assert.equal(result.maxSeconds,80*60);
 assert.equal(measure([-90*m],60*m,1).overdueSeconds,3600);
 assert.equal(measure([30*m,0],60*m,1).overdueSeconds,0);
 assert.equal(measure([30*m],60*m,1).overdueSeconds,null);
 assert.equal(measure([],60*m,1).currentAgeSeconds,null);
});

test('cached responses count only while published and retention does not reset age',()=>{
 const row=(published,source,retained=false)=>({published:published*m,feeds:[{
   league:'NBA',ok:true,events:[],day:easternDay(published*m),retained,observedAt:new Date(published*m).toISOString(),
   responseAt:new Date(source*m).toISOString()
 }]});
 const history=[row(1435,1435,true),row(1420,1380),row(1400,1400),row(0,0)];
 const age=sourceAge(history,'NBA',1440*m);
 assert.equal(age.currentAgeSeconds,3600);
 assert.equal(age.overdueSeconds,(1370+20)*60);
 assert.equal(sourceAge(history.slice(0,3),'NBA',1440*m).overdueSeconds,null);
 assert.throws(()=>sourceAge(history.reverse().slice(1),'NBA',1440*m),/order/);
});

test('a malformed league report cannot hide a 40-minute outage',()=>{
 const now=Date.parse('2026-12-31T17:00Z');
 for(const bad of [{ok:'false'},{day:'2026-12-29'},{events:null},
                   {events:[{start:'2026-12-30T20:00Z'}]}, {duplicate:true},{missing:true}]){
   const history=Array.from({length:73},(_,i)=>{
     const published=now-20*i*m;
     const observedAt=new Date(published).toISOString();
     const day=easternDay(published);
     return {published,feeds:[{league:'NBA',ok:true,observedAt,events:[],day}]};
   });
   assert.equal(sourceAge(history,'NBA',now).pass,true);
   const feeds=history[1].feeds;
   if(bad.duplicate)feeds.push({...feeds[0]});
   else if(bad.missing)history[1].feeds=null;
   else Object.assign(feeds[0],bad);
   const age=sourceAge(history,'NBA',now);
   assert.equal(age.pass,false,JSON.stringify(bad));
   assert.equal(age.maxSeconds,2400);
   assert.equal(age.overdueSeconds,600);
 }
});
