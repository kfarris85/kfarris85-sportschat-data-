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

const stamp=seconds=>new Date(seconds*1000).toISOString();
const prior={...old.feeds[0],day:'2026-12-28',observedAt:stamp(1200),responseAt:stamp(1100)};
const previous={schemaVersion:1,feeds:[prior]};
const incoming=(seconds,day=prior.day)=>({status:'fulfilled',value:{
 league:'NFL',day,observedAt:stamp(2400),responseAt:stamp(seconds),events:[{id:'new'}]
}});

test('a later download cannot overwrite a newer same-day source',()=>{
 const feeds=buildSnapshot([incoming(900),good],['NFL','NBA'],previous,new Date(2400000)).feeds;
 assert.equal(feeds[0].retained,true);
 assert.equal(feeds[0].observedAt,prior.observedAt);
 assert.equal(feeds[0].responseAt,prior.responseAt);
 assert.deepEqual(feeds[0].events,prior.events);
 assert.equal(feeds[1].ok,true);
 assert.throws(()=>buildSnapshot([incoming(900)],['NFL'],previous,new Date(2400000)));
});

test('date rollover and same-second corrections are accepted',()=>{
 for(const candidate of [incoming(900,'2026-12-29'),incoming(1100),incoming(1300)]){
  const [feed]=buildSnapshot([candidate],['NFL'],previous,new Date(2400000)).feeds;
  assert.equal(feed.retained,undefined);
  assert.equal(feed.events[0].id,'new');
 }
});

test('retention expires on the earlier of response and retrieval',()=>{
 const run=seconds=>buildSnapshot([fail,good],['NFL','NBA'],previous,new Date(seconds*1000)).feeds[0];
 assert.equal(run(1100+86399).retained,true);
 assert.equal(run(1100+86400).ok,false);
});

test('missing HTTP date uses retrieval time without inventing provenance',()=>{
 const noDate={...incoming(1100).value,responseAt:null};
 const [feed]=buildSnapshot([{status:'fulfilled',value:noDate}],['NFL'],previous,new Date(2400000)).feeds;
 assert.equal(feed.responseAt,null);
 const baseline={schemaVersion:1,feeds:[{...prior,responseAt:null,observedAt:stamp(1200.8)}]};
 assert.equal(buildSnapshot([incoming(1200)],['NFL'],baseline,new Date(2400000)).feeds[0].ok,true);
 assert.throws(()=>buildSnapshot([incoming(1199)],['NFL'],baseline,new Date(2400000)));
});

test('a retained observation must have a valid calendar date and explicit zone',()=>{
 const now=new Date('2026-03-02T16:00Z');
 const feed={...old.feeds[0],observedAt:'2026-02-30T15:00Z'};
 const result=buildSnapshot([fail,good],['NFL','NBA'],{schemaVersion:1,feeds:[feed]},now);
 assert.equal(result.feeds[0].ok,false);
});

test('a previous feed with an ambiguous start cannot be retained',()=>{
 const feed={...old.feeds[0],events:[{start:'1970-01-01T00:00'}]};
 const result=buildSnapshot([fail,good],['NFL','NBA'],{schemaVersion:1,feeds:[feed]},new Date(100));
 assert.equal(result.feeds[0].ok,false);
});

test('overnight retention honors the original Eastern date and source clock',()=>{
 const now=new Date('2026-12-31T05:10Z');
 const feed={...old.feeds[0],observedAt:'2026-12-31T04:58Z',day:'2026-12-30',
   events:[{start:'2026-12-31T04:00Z',league:'NFL',id:'1',teams:[{id:'a',name:'A',home:true,score:0},{id:'b',name:'B',home:false,score:null}]}]};
 const retained=()=>buildSnapshot([fail,good],['NFL','NBA'],{schemaVersion:1,feeds:[feed]},now).feeds[0];
 assert.equal(retained().day,'2026-12-30');
 assert.equal(retained().retained,true);
 feed.day='2026-12-31';
 assert.equal(retained().ok,false);
 feed.day='2026-12-30';
 feed.responseAt='2026-12-31T05:05Z';
 assert.equal(retained().ok,false);
});

test('ambiguous or unsuccessful previous feeds cannot become retained scores',()=>{
 const feed=old.feeds[0];
 for(const feeds of [[{...feed,ok:'false'}],[feed,feed],null]){
   const next=buildSnapshot([fail,good],['NFL','NBA'],{schemaVersion:1,feeds},new Date(100));
   assert.equal(next.feeds[0].ok,false);
 }
});
