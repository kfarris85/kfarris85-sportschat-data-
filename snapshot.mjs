export function buildSnapshot(results, keys, previous, now=new Date()) {
  if (!results.some(r=>r.status==='fulfilled')) throw Error('All feeds failed, retaining snapshot');
  const feeds=results.map((result,i)=>{
    const league=keys[i];
    if(result.status==='fulfilled') return {...result.value,ok:true};
    const old=previous?.schemaVersion===1 && previous.feeds.find(f=>f.league===league && f.ok);
    const age=now-Date.parse(old?.observedAt);
    if(age>=0 && age<86400000 && Array.isArray(old.events))
      return {...old,retained:true,error:'Refresh failed'};
    return {league,ok:false,error:'Feed unavailable',events:[]};
  });
  return {schemaVersion:1,generatedAt:now.toISOString(),feeds};
}
