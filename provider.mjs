import {responseTime} from './freshness.mjs';
import {leagues} from './leagues.mjs';
export {leagues};

function providerId(value){
  const id=typeof value==='string'?value.trim():Number.isSafeInteger(value)?String(value):'';
  if(!id||id.startsWith('bdl:'))throw Error('Invalid provider ID');
  return id;
}

function score(value){
  if(typeof value==='string'){
    value=value.trim();
    if(!value)return null;
    if(!/^\d+$/.test(value))throw Error('Invalid score');
    value=Number(value);
  }
  if(value==null)return null;
  if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid score');
  return value;
}

function team(t){
  const name=t?.team?.displayName;
  if(typeof name!=='string'||!name.trim()||!['home','away'].includes(t.homeAway))
    throw Error('Invalid team or side');
  return {id:providerId(t.team.id),name:name.trim(),home:t.homeAway==='home',score:score(t.score)};
}

export function normalize(payload,league,observedAt){
  if(!Array.isArray(payload?.events))throw Error('Missing events');
  const seen=new Set();
  return payload.events.map(e=>{
    const c=e?.competitions?.[0];
    const id=providerId(e?.id);
    if(seen.has(id)||!Array.isArray(c?.competitors)||c.competitors.length!==2)
      throw Error('Invalid or duplicate event');
    const teams=c.competitors.map(team);
    if(teams[0].id===teams[1].id||teams[0].home===teams[1].home)
      throw Error('Invalid team pairing');
    seen.add(id);
    const type=e.status?.type??c.status?.type??{};
    const statusName=typeof type.name==='string'?type.name:'';
    const statusDetail=typeof type.shortDetail==='string'?type.shortDetail:'';
    // Older clients render unknown instead of falsely claiming a final result.
    const interrupted=/POSTPON|CANCEL|SUSPEND|DELAY|ABANDON|INTERRUPT|\bPPD\b/i.test(statusName+' '+statusDetail);
    const status=interrupted?'unknown':type.state??'unknown';
    return {id,league,start:e.date,status,statusName,statusDetail,observedAt,source:'ESPN',teams};
  });
}

import {easternDay,instant} from './calendar.mjs';

export async function fetchLeague(league,day=easternDay(),fetcher=fetch){
  const path=leagues[league];
  const group=league==='NCAAB'?50:league==='NCAAF'?80:null;
  const query='?dates='+day.replaceAll('-','')+(group?'&groups='+group+'&limit=400':'');
  const url='https://site.api.espn.com/apis/site/v2/sports/'+path+'/scoreboard'+query;
  const response=await fetcher(url,{signal:AbortSignal.timeout(15000),cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const payload=await response.json();
  const observedAt=new Date().toISOString();
  const responseAt=responseTime(response.headers);
  const games=normalize(payload,league,observedAt);
  if(games.some(g=>!Number.isFinite(instant(g.start))))throw Error('Invalid game time');
  const events=games.filter(g=>easternDay(new Date(g.start))===day);
  if(games.length&&!events.length)throw Error('No games match requested date');
  return {league,day,observedAt,responseAt,events};
}
