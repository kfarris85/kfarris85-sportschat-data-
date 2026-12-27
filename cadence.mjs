// Input is newest first. Include the open interval and require a baseline
// at or before the window so a short history cannot be counted as a pass.
export function measure(times,now=Date.now(),hours=24){
  const start=now-hours*3600000;
  let newer=now;
  const gaps=[];
  for(const stamp of times){
    if(!Number.isFinite(stamp)||stamp>newer)throw Error('Invalid or reversed timestamp');
    gaps.push({from:new Date(stamp).toISOString(),to:new Date(newer).toISOString(),seconds:(newer-stamp)/1000});
    newer=stamp;
    if(newer<=start)break;
  }
  const covered=newer<=start;
  const breaches=gaps.filter(g=>g.seconds>1800);
  return {covered,pass:covered&&!breaches.length,intervals:gaps.length,
    maxSeconds:gaps.length?Math.max(...gaps.map(g=>g.seconds)):null,breaches};
}

// Age immediately before each replacement, including the still-open interval.
// Missing HTTP Date can only establish retrieval age, so report that separately.
export function sourceAge(records,league,now=Date.now()){
  const start=now-86400000;
  let end=now,maxSeconds=null,retrievalOnly=0;
  for(const record of records){
    const feed=record.feeds.find(f=>f.league===league&&f.ok&&!f.retained);
    if(!feed)continue;
    const observed=Date.parse(feed.observedAt);
    const response=Date.parse(feed.responseAt??feed.observedAt);
    if(!Number.isFinite(observed)||!Number.isFinite(response)||response>observed+60000)
      throw Error('Invalid source time for '+league);
    if(feed.responseAt==null)retrievalOnly++;
    maxSeconds=Math.max(maxSeconds??0,(end-Math.min(observed,response))/1000);
    end=record.published;
    if(end<=start)break;
  }
  return {pass:end<=start&&maxSeconds<=1800,maxSeconds,retrievalOnly};
}
