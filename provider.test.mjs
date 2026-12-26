import test from 'node:test';import assert from 'node:assert/strict';import {normalize} from './provider.mjs';test('empty slate is valid',()=>assert.deepEqual(normalize({events:[]},'NBA','now'),[]));test('malformed feed fails',()=>assert.throws(()=>normalize({},'NBA','now')));test('missing score remains null',()=>{let t={team:{id:1,displayName:'A'},homeAway:'home'};let e={id:1,competitions:[{competitors:[t,{...t,score:'0'}]}]};let a=normalize({events:[e]},'NBA','now');assert.equal(a[0].teams[0].score,null);assert.equal(a[0].teams[1].score,0)});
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
