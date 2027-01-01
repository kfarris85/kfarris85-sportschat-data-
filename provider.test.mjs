import test from 'node:test';import assert from 'node:assert/strict';import {normalize} from './provider.mjs';test('empty slate is valid',()=>assert.deepEqual(normalize({events:[]},'NBA','now'),[]));test('malformed feed fails',()=>assert.throws(()=>normalize({},'NBA','now')));test('missing score remains null',()=>{let t={team:{id:1,displayName:'A'},homeAway:'home'};let e={id:1,competitions:[{competitors:[t,{team:{id:2,displayName:'B'},homeAway:'away',score:'0'}]}]};let a=normalize({events:[e]},'NBA','now');assert.equal(a[0].teams[0].score,null);assert.equal(a[0].teams[1].score,0)});
const game={id:'77',date:'2026-12-26T17:00Z',competitions:[{competitors:['away','home'].map(homeAway=>({team:{id:homeAway,displayName:homeAway},homeAway}))}]};
test('interrupted games carry original status and cannot appear final in old clients',()=>{
 for(const name of ['STATUS_POSTPONED','STATUS_CANCELED','STATUS_SUSPENDED','STATUS_DELAYED']){
   const type={name,state:'post',shortDetail:'Unconfirmed'};
   const [g]=normalize({events:[{...game,status:{type}}]},'NBA','now');
   assert.equal(g.status,'unknown');
   assert.equal(g.statusName,name);
 }
});
test('competition overtime clock is preserved and duplicate IDs rejected',()=>{
 const type={name:'STATUS_IN_PROGRESS',state:'in',shortDetail:'OT 1:12'};
 const [g]=normalize({events:[{...game,competitions:[{...game.competitions[0],status:{type}}]}]},'NBA','now');
 assert.equal(g.statusDetail,'OT 1:12');
 assert.equal(g.status,'in');
 assert.throws(()=>normalize({events:[game,game]},'NBA','now'),/duplicate/);
});

test('invalid team pairings cannot replace a usable snapshot',()=>{
 const [away,home]=game.competitions[0].competitors;
 for(const broken of [{...home,homeAway:'away'},{...home,homeAway:undefined},
   {...home,team:away.team},{...home,team:{displayName:'No ID'}},
   {...home,team:{id:'bdl:7',displayName:'Other source'}},
   {...home,team:{id:7,displayName:'  '}}]){
  const event={...game,competitions:[{competitors:[away,broken]}]};
  assert.throws(()=>normalize({events:[event]},'NBA','now'));
 }
});

test('only nonnegative whole scores are accepted and blank scores stay missing',()=>{
 const [away,home]=game.competitions[0].competitors;
 const read=score=>normalize({events:[{...game,competitions:[{
  competitors:[away,{...home,score}]
 }]}]},'NBA','now')[0].teams[1].score;
 for(const invalid of [false,true,[],[7],{},-1,1.2,'1e2','0x10','?',Infinity,Number.MAX_SAFE_INTEGER+1])
  assert.throws(()=>read(invalid),/score/);
 for(const missing of [null,undefined,'','  '])assert.equal(read(missing),null);
 assert.equal(read(' 0 '),0);
 assert.equal(read('107'),107);
});

import {fetchLeague} from './provider.mjs';
import {buildSnapshot} from './snapshot.mjs';

test('malformed score during a partial outage retains original score and clocks',async()=>{
 const day='2026-12-26', observedAt=day+'T18:00Z', responseAt=day+'T17:59Z';
 const event=structuredClone(game);
 event.competitions[0].competitors[0].score='15';
 const old={league:'NBA',ok:true,day,observedAt,responseAt,
   events:normalize({events:[event]},'NBA',observedAt)};
 event.competitions[0].competitors[0].score=false;
 const results=await Promise.allSettled([
   fetchLeague('NBA',day,async()=>Response.json({events:[event]})),
   fetchLeague('NFL',day,async()=>Response.json({events:[]}))
 ]);
 const snapshot=buildSnapshot(results,['NBA','NFL'],{schemaVersion:1,feeds:[old]},new Date(day+'T18:20Z'));
 assert.deepEqual(snapshot.feeds[0],{...old,retained:true,error:'Refresh failed'});
 assert.equal(snapshot.feeds[0].events[0].teams[0].score,15);
 assert.equal(snapshot.feeds[1].ok,true);
});
