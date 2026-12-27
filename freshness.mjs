import {easternDay} from './calendar.mjs';
// HTTP Date is the response origin time, not the time of the last scoring play.
export function responseTime(headers, now=Date.now()){
  const stamp=Date.parse(headers.get('date'));
  if(!Number.isFinite(stamp))return null;
  if(stamp>now+60000 || now-stamp>1800000)throw Error('Outdated provider response');
  return new Date(stamp).toISOString();
}

export function due(snapshot,now=Date.now()){
  const recent=stamp=>Date.parse(stamp)<=now+60000&&now-Date.parse(stamp)<20*60000;
  const t=Date.parse(snapshot?.generatedAt);
  return !Number.isFinite(t)||t>now+60000||now-t>=20*60000||
    !Array.isArray(snapshot.feeds)||!snapshot.feeds.length||
    !snapshot.feeds.every(f=>f?.ok&&(!f.day||f.day===easternDay(now))&&!f.retained&&recent(f.observedAt)&&(f.responseAt==null||recent(f.responseAt)));
}
