import {responseTime} from './freshness.mjs';
export const leagues={NFL:'football/nfl',NCAAF:'football/college-football',NBA:'basketball/nba',NCAAB:'basketball/mens-college-basketball',MLB:'baseball/mlb',NHL:'hockey/nhl',EPL:'soccer/eng.1',MLS:'soccer/usa.1'};
export function normalize(payload,league,observedAt){
  if(!Array.isArray(payload?.events))throw Error('Missing events');
  const seen=new Set();
  return payload.events.map(e=>{
    const c=e?.competitions?.[0];
    const id=String(e?.id??'');
    if(!id||seen.has(id)||!Array.isArray(c?.competitors)||c.competitors.length!==2)
      throw Error('Invalid or duplicate event');
    seen.add(id);
    const type=e.status?.type??c.status?.type??{};
    const statusName=typeof type.name==='string'?type.name:'';
    const statusDetail=typeof type.shortDetail==='string'?type.shortDetail:'';
    // Older clients render unknown instead of falsely claiming a final result.
    const interrupted=/POSTPON|CANCEL|SUSPEND|DELAY|ABANDON|INTERRUPT|\bPPD\b/i.test(statusName+' '+statusDetail);
    const status=interrupted?'unknown':type.state??'unknown';
    return {id,league,start:e.date,status,statusName,statusDetail,observedAt,source:'ESPN',
      teams:c.competitors.map(t=>({id:String(t.team.id),name:t.team.displayName,
        home:t.homeAway==='home',score:t.score==null||t.score===''?null:Number(t.score)}))};
  });
}

import {easternDay} from './calendar.mjs';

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
  const events=games.filter(g=>easternDay(new Date(g.start))===day);
  if(games.length&&!events.length)throw Error('No games match requested date');
  return {league,day,observedAt,responseAt,events};
}
