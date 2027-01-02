// Read-only observer. Only collect.yml can write snapshots.
import {execFileSync,spawnSync} from 'node:child_process';
import {due} from './freshness.mjs';
import {openSync,closeSync,constants,readFileSync,ftruncateSync,writeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const cooldown=240000;
const repo='kfarris85/kfarris85-sportschat-data-';
const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8',timeout:30000,maxBuffer:10000000});
const get=path=>JSON.parse(gh('api','repos/'+repo+'/'+path));
const readSnapshot=()=>JSON.parse(gh('api','-H','Accept: application/vnd.github.raw+json','repos/'+repo+'/contents/snapshots/latest.json?ref=main'));
let snapshot=readSnapshot();
function dispatchIfIdle(){
  // flock on an inherited descriptor locks the same open file description
  // held by this process, including while gh waits for a response.
  const fd=openSync(join(tmpdir(),'sc-collector-dispatch.lock'),
    constants.O_CREAT|constants.O_RDWR|constants.O_NOFOLLOW,0o600);
  try{
    const lock=spawnSync('flock',['-n','-E','75','3'],{stdio:['ignore','ignore','inherit',fd]});
    if(lock.status===75)return;
    if(lock.status!==0)throw Error('Cannot lock collector dispatch');
    const last=Number(readFileSync(fd,'utf8'));
    const age=Date.now()-last;
    if(age>=0&&age<cooldown)return;
    const runs=get('actions/workflows/collect.yml/runs?branch=main&per_page=5').workflow_runs;
    if(runs.some(r=>r.status!=='completed'||Date.now()-Date.parse(r.created_at)<cooldown))return;
    // Scheduled runs do not share this host lock. Recheck before reserving
    // so a publication during the initial read or run lookup cancels dispatch.
    snapshot=readSnapshot();
    if(!due(snapshot))return;
    // Reserve before sending. A timeout may mean GitHub already accepted it.
    ftruncateSync(fd,0);
    writeSync(fd,String(Date.now()),0);
    console.log('Dispatching collector');
    gh('workflow','run','collect.yml','--repo',repo,'--ref','main');
    console.log('Collector dispatch accepted');
  }finally{
    closeSync(fd);
  }
}
if(due(snapshot)){
  dispatchIfIdle();
  if(process.argv.includes("--supervised")&&due(snapshot))process.exitCode=75;
}
console.log('Last publication',snapshot.generatedAt);
