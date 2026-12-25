import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from './provider.mjs';
const observedAt='2026-01-01T00:00:00Z';
function fixture(){return {events:[{id:'1',date:observedAt,status:{type:{state:'pre'}},competitions:[{competitors:[{team:{id:'a',displayName:'A'},homeAway:'home',score:'0'},{team:{id:'b',displayName:'B'},homeAway:'away',score:''}]}]}]}}
test('preserves zero and distinguishes missing scores',()=>{const [e]=normalize(fixture(),'NFL',observedAt);assert.equal(e.teams[0].score,0);assert.equal(e.teams[1].score,null);assert.equal(e.teams[0].home,true);assert.equal(e.teams[1].home,false);assert.equal(e.observedAt,observedAt);assert.equal(e.source,'ESPN');assert.equal(e.league,'NFL')});
test('empty schedule is valid but missing events is not',()=>{assert.deepEqual(normalize({events:[]},'NFL',observedAt),[]);assert.throws(()=>normalize({},'NFL',observedAt))});
test('rejects incomplete competition',()=>{const f=fixture();f.events[0].competitions[0].competitors.pop();assert.throws(()=>normalize(f,'NFL',observedAt))});
