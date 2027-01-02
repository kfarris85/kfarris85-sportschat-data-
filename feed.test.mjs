import test from 'node:test';
import assert from 'node:assert/strict';
import {due} from './freshness.mjs';
import {successfulFeed} from './cadence.mjs';
import {buildSnapshot} from './snapshot.mjs';
import {leagues} from './leagues.mjs';

const day='2027-01-01', observedAt=day+'T18:00Z', now=Date.parse(observedAt);
const game={id:'12',league:'NBA',start:observedAt,status:'in',source:'ESPN',teams:[
  {id:'1',home:false,name:'Away',score:0},{id:'2',home:true,name:'Home',score:null}
]};

function check(events,valid,source='ESPN'){
 const feeds=Object.keys(leagues).map(league=>({league,day,observedAt,ok:true,events:[]}));
 const nba=feeds.find(f=>f.league==='NBA');
 Object.assign(nba,{source,events});
 const snapshot={schemaVersion:1,generatedAt:observedAt,feeds};
 assert.equal(due(snapshot,now),!valid);
 assert.equal(successfulFeed({feeds,published:now},'NBA')!==null,valid);
 const results=[{status:'rejected'},{status:'fulfilled',value:feeds.find(f=>f.league==='NFL')}];
 const retained=buildSnapshot(results,['NBA','NFL'],snapshot,new Date(now)).feeds[0];
 assert.equal(retained.ok,valid);
}

test('renewal, audit and retention agree on invalid score records',()=>{
 check([game],true);
 check([],true);
 check([game,game],false);
 check([{...game,league:'NFL'}],false);
 check([{...game,id:'bdl:12'}],false);
 for(const patch of [{id:'1'},{home:false},{name:' '},{score:-1},{score:1.5},{score:'0'},{score:false}]){
   check([{...game,teams:[game.teams[0],{...game.teams[1],...patch}]}],false);
 }
});

test('alternative NBA records require source-specific identities',()=>{
 const alt={...game,id:'bdl:12',source:'BALLDONTLIE',teams:game.teams.map(t=>({...t,id:'bdl:'+t.id}))};
 check([alt],true,alt.source);
 check([alt],false);
 check([game],false,alt.source);
});
