import {execFileSync} from 'node:child_process';

const day=86400000;
export function summarizeSchedule(pages,now){
  const start=now-day;
  const runs=new Map();
  if(!pages.length)throw Error('No Actions response');
  for(const page of pages){
    for(const run of page.workflow_runs){
      const created=Date.parse(run.created_at);
      if(!Number.isSafeInteger(run.id)||!Number.isFinite(created)||run.event!=='schedule')
        throw Error('Invalid scheduled run');
      runs.set(run.id,run);
    }
  }
  if(pages.some(page=>page.total_count!==runs.size))throw Error('Incomplete Actions history');
  const rows=[...runs.values()].filter(r=>Date.parse(r.created_at)>start&&Date.parse(r.created_at)<=now)
    .sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at));
  const times=[start,...rows.map(r=>Date.parse(r.created_at)),now];
  const gaps=times.slice(1).map((end,i)=>(end-times[i])/1000);
  const attempts=rows.map(r=>{
    const created=Date.parse(r.created_at),started=Date.parse(r.run_started_at);
    const finished=r.status==='completed'?Date.parse(r.updated_at):NaN;
    return {id:r.id,createdAt:r.created_at,result:r.conclusion??r.status,
      startDelaySeconds:started>=created?(started-created)/1000:null,
      elapsedSeconds:finished>=created?(finished-created)/1000:null};
  });
  return {longestCreationGapSeconds:Math.max(...gaps),gapsOver30Minutes:gaps.filter(s=>s>1800).length,attempts};
}

export function readSchedule(now){
  const since=new Date(now-day).toISOString().split('.')[0]+'Z';
  const query='repos/kfarris85/kfarris85-sportschat-data-/actions/workflows/collect.yml/runs'+
    '?branch=main&event=schedule&per_page=100&created='+encodeURIComponent('>='+since);
  const pages=[];
  // Filtered Actions searches return at most 1,000 runs.
  for(let n=1;n<=10;n++){
    const page=JSON.parse(execFileSync('gh',['api',query+'&page='+n],
      {encoding:'utf8',timeout:30000,maxBuffer:10000000}));
    pages.push(page);
    if(page.workflow_runs.length<100||page.total_count<=100*n)break;
  }
  return summarizeSchedule(pages,now);
}
