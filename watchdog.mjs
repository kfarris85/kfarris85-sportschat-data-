// Read-only observer. Only collect.yml can write snapshots.
import {execFileSync} from 'node:child_process';
import {due} from './freshness.mjs';
const repo='kfarris85/kfarris85-sportschat-data-';
const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8',timeout:30000,maxBuffer:10000000});
const get=path=>JSON.parse(gh('api','repos/'+repo+'/'+path));
const snapshot=JSON.parse(gh('api','-H','Accept: application/vnd.github.raw+json','repos/'+repo+'/contents/snapshots/latest.json?ref=main'));
if(due(snapshot)){
  const runs=get('actions/workflows/collect.yml/runs?branch=main&per_page=5').workflow_runs;
  if(!runs.some(r=>r.status!=='completed'||Date.now()-Date.parse(r.created_at)<240000)){
    console.log('Dispatching collector');
    gh('workflow','run','collect.yml','--repo',repo,'--ref','main');
    console.log('Collector dispatch accepted');
  }
}
console.log('Last publication',snapshot.generatedAt);
