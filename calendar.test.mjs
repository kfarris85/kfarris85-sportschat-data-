import test from 'node:test';
import assert from 'node:assert/strict';
import {easternDay} from './calendar.mjs';
import {fetchLeague,leagues} from './provider.mjs';
import {due} from './freshness.mjs';

test('spring and winter Eastern midnight use different UTC offsets',()=>{
  assert.equal(easternDay(new Date('2026-12-26T04:59Z')),'2026-12-25');
  assert.equal(easternDay(new Date('2026-12-26T05:00Z')),'2026-12-26');
  assert.equal(easternDay(new Date('2026-05-26T04:00Z')),'2026-05-26');
});
test('midnight triggers a refresh even for a recent prior-day snapshot',()=>{
  const observedAt='2026-12-26T04:59Z';
  const snapshot={schemaVersion:1,generatedAt:observedAt,feeds:Object.keys(leagues).map(league=>({
    league,events:[],ok:true,observedAt,day:'2026-12-25'
  }))};
  assert.equal(due(snapshot,Date.parse(observedAt)),false);
  assert.equal(due(snapshot,Date.parse('2026-12-26T05:01Z')),true);
});
const game=date=>({date,id:date,competitions:[{competitors:['home','away'].map(homeAway=>({homeAway,team:{id:homeAway,displayName:homeAway}}))}]});
const reply=events=>Response.json({events});
test('date is explicit, college groups survive and late games stay on their Eastern day',async()=>{
  const feed=await fetchLeague('NCAAB','2026-12-26',async url=>{
    assert.match(url,/scoreboard\?dates=20261226&groups=50&limit=400$/);
    return reply([game('2026-12-26T03:30Z'),game('2026-12-27T03:30Z')]);
  });
  assert.deepEqual(feed.events.map(e=>e.start),['2026-12-27T03:30Z']);
});
test('wrong-day payload is distinguishable from confirmed empty date',async()=>{
  await assert.rejects(fetchLeague('NBA','2026-12-26',async()=>reply([game('2026-12-26T03:30Z')])),/requested date/);
  const feed=await fetchLeague('NBA','2026-12-26',async()=>reply([]));
  assert.deepEqual(feed.events,[]);
});

test('one ambiguous or impossible start invalidates the slate before date filtering',async()=>{
  for(const start of ['2026-12-26T15:00','2026-02-30T15:00Z','2026-12-26']){
    await assert.rejects(fetchLeague('NBA','2026-12-26',async()=>
      reply([game('2026-12-26T18:00-05:00'),game(start)])),/game time/);
  }
});
