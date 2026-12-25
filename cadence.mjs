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
