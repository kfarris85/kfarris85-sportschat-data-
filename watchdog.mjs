// Read-only observer. Only collect.yml can write snapshots.
import {execFileSync} from 'node:child_process';
import {due} from './freshness.mjs';
const repo='kfarris85/kfarris85-sportschat-data-';
const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8',timeout:30000});
const get=path=>JSON.parse(gh('api','repos/'+repo+'/'+path));
const file=get('contents/snapshots/latest.json?ref=main');
const snapshot=JSON.parse(Buffer.from(file.content,'base64'));
console.log('Last publication',snapshot.generatedAt);
if(due(snapshot)){
  const runs=get('actions/workflows/collect.yml/runs?branch=main&per_page=5').workflow_runs;
  if(!runs.some(r=>r.status!=='completed'||Date.now()-Date.parse(r.created_at)<240000)){
    console.log('Dispatching collector');
    gh('workflow','run','collect.yml','--repo',repo,'--ref','main');
  }
}
