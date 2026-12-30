import {leagues} from './leagues.mjs';
import {easternDay,instant} from './calendar.mjs';
// HTTP Date is the response origin time, not the time of the last scoring play.
export function responseTime(headers, now=Date.now()){
  const stamp=Date.parse(headers.get('date'));
  if(!Number.isFinite(stamp))return null;
  if(stamp>now+60000 || now-stamp>1800000)throw Error('Outdated provider response');
  return new Date(stamp).toISOString();
}

export function due(snapshot,now=Date.now()){
  const recent=stamp=>{
    const time=instant(stamp);
    return time<=now+60000&&now-time<20*60000;
  };
  if(snapshot?.schemaVersion!==1||!recent(snapshot.generatedAt)||!Array.isArray(snapshot.feeds))return true;
  const missing=new Set(Object.keys(leagues));
  const day=easternDay(now);
  for(const feed of snapshot.feeds){
    if(!missing.delete(feed?.league)||feed.ok!==true||feed.retained||
       feed.day!==day||!Array.isArray(feed.events)||feed.events.some(g=>!Number.isFinite(instant(g?.start)))||
       !recent(feed.observedAt)||
       (feed.responseAt!=null&&!recent(feed.responseAt)))return true;
  }
  return missing.size!==0;
}
