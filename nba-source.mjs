// Isolated NBA Games adapter. Never pass these IDs to ESPN's summary endpoint.
import {easternDay,instant} from './calendar.mjs';
import {responseTime} from './freshness.mjs';

const states=new Map([['scheduled','pre'],['in_progress','in'],['final','post']]);
const validId=id=>Number.isSafeInteger(id)&&id>0;
function team(row,home,state){
  const side=home?'home_team':'visitor_team';
  const t=row[side], score=row[side+'_score'];
  if(!validId(t?.id)||typeof t.full_name!=='string'||!t.full_name.trim())
    throw Error('Invalid NBA team');
  if(score!=null&&(!Number.isSafeInteger(score)||score<0))throw Error('Invalid NBA score');
  return {id:'bdl:'+t.id,name:t.full_name.trim(),home,score:state==='pre'?null:score??null};
}

export async function readNbaGames(day,{key,fetcher=fetch}={}){
  if(typeof key!=='string'||!key.trim())throw Error('NBA Games credential unavailable');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||
    new Date(day).toISOString().slice(0,10)!==day)throw Error('Invalid calendar date');
  const url=new URL('https://api.balldontlie.io/v1/games');
  url.searchParams.set('dates[]',day);
  url.searchParams.set('per_page','100');
  const res=await fetcher(url,{headers:{Authorization:key},redirect:'error',
    cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('NBA Games HTTP '+res.status);
  const payload=await res.json();
  if(!Array.isArray(payload?.data)||payload.meta?.next_cursor!=null)
    throw Error('Incomplete NBA Games response');
  const observedAt=new Date().toISOString(), responseAt=responseTime(res.headers);
  const seen=new Set();
  const events=payload.data.map(row=>{
    if(!validId(row?.id)||seen.has(row.id))throw Error('Invalid or duplicate NBA event');
    seen.add(row.id);
    const start=row.datetime;
    if(typeof start!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(start)||
      !Number.isFinite(instant(start))||easternDay(new Date(start))!==day)
      throw Error('NBA game outside requested Eastern day');
    const phase=row.postponed===true?'postponed':row.status_state;
    const status=states.get(phase)??'unknown';
    const teams=[team(row,false,status),team(row,true,status)];
    if(teams[0].id===teams[1].id)throw Error('Duplicate NBA team');
    const statusDetail=status==='unknown'?String(phase??'unknown'):
      [row.status,status==='in'?row.time:null].filter(v=>typeof v==='string'&&v.trim()).join(' ');
    return {league:'NBA',source:'BALLDONTLIE',id:'bdl:'+row.id,start,observedAt,
      status,statusName:String(phase??'unknown'),statusDetail,teams};
  });
  return {league:'NBA',source:'BALLDONTLIE',day,observedAt,responseAt,events};
}
