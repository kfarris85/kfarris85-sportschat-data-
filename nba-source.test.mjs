import test from 'node:test';
import assert from 'node:assert/strict';
import {readNbaGames} from './nba-source.mjs';
const day='2026-12-28';
const row={id:1,datetime:'2026-12-29T04:59:00Z',status_state:'in_progress',status:'Q2',time:'4:00',
  home_team:{id:10,full_name:'Fixture Home'},visitor_team:{id:20,full_name:'Fixture Away'},
  home_team_score:0,visitor_team_score:null};
const read=(data=[row],meta={},date=new Date())=>readNbaGames(day,{key:'fixture',fetcher:async(url,opts)=>{
  assert.equal(url.origin,'https://api.balldontlie.io');
  assert.equal(url.pathname,'/v1/games');
  assert.equal(url.searchParams.get('dates[]'),day);
  assert.equal(url.searchParams.get('per_page'),'100');
  assert.equal(opts.headers.Authorization,'fixture');
  assert.equal(opts.redirect,'error');
  assert.ok(!url.href.includes('fixture'));
  return Response.json({data,meta},{headers:{date:date.toUTCString()}});
}});
test('NBA games preserve source time, isolated IDs, zero and missing scores',async()=>{
  const date=new Date(Date.now()-60000);
  const feed=await read([row],{},date);
  assert.equal(feed.responseAt,new Date(date.toUTCString()).toISOString());
  const [game]=feed.events;
  assert.equal(game.id,'bdl:1');
  assert.equal(game.status,'in');
  assert.equal(game.statusDetail,'Q2 4:00');
  assert.deepEqual(game.teams.map(t=>t.score),[null,0]);
  assert.deepEqual((await read([])).events,[]);
});
test('NBA schedule placeholders and interruptions cannot imply a result',async()=>{
  for(const [phase,state] of [['scheduled','pre'],['final','post'],['suspended','unknown'],['unknown','unknown']]){
    const [game]=(await read([{...row,status_state:phase}])).events;
    assert.equal(game.status,state);
    if(state==='pre')assert.equal(game.teams[1].score,null);
  }
  assert.equal((await read([{...row,postponed:true}])).events[0].statusDetail,'postponed');
});
test('reject stale, partial, ambiguous and wrong-day NBA responses',async()=>{
  for(const bad of [{datetime:'2026-12-29T05:00:00Z'},{datetime:'2026-12-28T15:00:00'},
    {id:null},{home_team:row.visitor_team},{visitor_team_score:-1}])
    await assert.rejects(read([{...row,...bad}]));
  await assert.rejects(read([row,row]),/duplicate/);
  await assert.rejects(read([row],{next_cursor:100}),/Incomplete/);
  await assert.rejects(read([row],{},new Date(0)),/Outdated/);
});
test('missing credentials stop before network and provider errors omit response bodies',async()=>{
  await assert.rejects(readNbaGames(day,{fetcher:()=>assert.fail()}),/credential/);
  await assert.rejects(readNbaGames(day,{key:'fixture',fetcher:async()=>new Response('private',{status:429})}),
    {message:'NBA Games HTTP 429'});
});
