import {instant} from './calendar.mjs';
const limit=30*60000;

// Only count time inside the audit window while this version was published.
// A delayed response can already be overdue when it first becomes available.
function overdueMs(start,published,source,end){
  return Math.max(0,end-Math.max(start,published,source+limit));
}

// Input is newest first. Include the open interval and require a baseline
// at or before the window so a short history cannot be counted as a pass.
export function measure(times,now=Date.now(),hours=24){
  const start=now-hours*3600000;
  let newer=now,overdue=0;
  const gaps=[];
  for(const stamp of times){
    if(!Number.isFinite(stamp)||stamp>newer)throw Error('Invalid or reversed timestamp');
    overdue+=overdueMs(start,stamp,stamp,newer);
    gaps.push({from:new Date(stamp).toISOString(),to:new Date(newer).toISOString(),seconds:(newer-stamp)/1000});
    newer=stamp;
    if(newer<=start)break;
  }
  const covered=newer<=start;
  const breaches=gaps.filter(g=>g.seconds>limit/1000);
  return {covered,pass:covered&&!breaches.length,intervals:gaps.length,
    currentAgeSeconds:gaps[0]?.seconds??null,overdueSeconds:covered?overdue/1000:null,
    maxSeconds:gaps.length?Math.max(...gaps.map(g=>g.seconds)):null,breaches};
}

// Age immediately before each replacement, including the still-open interval.
// Missing HTTP Date can only establish retrieval age, so report that separately.
export function sourceAge(records,league,now=Date.now()){
  const start=now-86400000;
  let end=now,maxSeconds=null,retrievalOnly=0,overdue=0,currentAgeSeconds=null;
  for(const record of records){
    const feed=record.feeds.find(f=>f.league===league&&f.ok&&!f.retained);
    if(!feed)continue;
    const observed=instant(feed.observedAt);
    const response=instant(feed.responseAt??feed.observedAt);
    if(!Number.isFinite(observed)||!Number.isFinite(response)||response>observed+60000)
      throw Error('Invalid source time for '+league);
    if(feed.responseAt==null)retrievalOnly++;
    if(!Number.isFinite(record.published)||record.published>end)throw Error('Invalid publication order');
    const source=Math.min(observed,response);
    const age=Math.max(0,end-source)/1000;
    currentAgeSeconds??=age;
    overdue+=overdueMs(start,record.published,source,end);
    maxSeconds=Math.max(maxSeconds??0,age);
    end=record.published;
    if(end<=start)break;
  }
  return {pass:end<=start&&maxSeconds<=limit/1000,maxSeconds,retrievalOnly,
    currentAgeSeconds,overdueSeconds:end<=start?overdue/1000:null};
}
