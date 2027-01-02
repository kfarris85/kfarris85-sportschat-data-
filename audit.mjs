import {verifyMain} from './audit-head.mjs';
import {instant} from './calendar.mjs';
import {readSchedule} from './schedule-audit.mjs';
import {leagues as expected} from './provider.mjs';
import {execFileSync} from 'node:child_process';
import {measure,sourceAge,successfulFeed} from './cadence.mjs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:10000000});
const path='snapshots/latest.json';
const online=process.argv.includes('--schedule');
const revision=git('rev-parse','--verify','refs/remotes/origin/main').trim();
if(online)verifyMain(git,revision);
const records=git('log',revision,'--first-parent','-n','160','--format=%H %ct','--',path)
  .trim().split('\n').filter(Boolean).map(line=>{
    const [sha,seconds]=line.split(' ');
    const snapshot=JSON.parse(git('show',sha+':'+path));
    return {sha,published:Number(seconds)*1000,generated:instant(snapshot.generatedAt),feeds:snapshot.feeds};
  });
if(!records.length)throw Error('No snapshot history');
const now=Date.now();
const publication=measure(records.map(r=>r.published),now);
const assembly=measure(records.map(r=>r.generated),now);
const leagues=Object.fromEntries(Object.keys(expected).map(league=>{
  const observations=records.flatMap(r=>{
    const feed=successfulFeed(r,league);
    return feed?[instant(feed.observedAt)]:[];
  });
  const {pass,maxSeconds,covered}=measure(observations,now);
  const age=sourceAge(records,league,now);
  return [league,{pass:pass&&age.pass,maxSeconds,covered,age}];
}));
const schedule=online?readSchedule(now):undefined;
if(online)verifyMain(git,revision);
console.log(JSON.stringify({asOf:new Date(now).toISOString(),revision,head:records[0].sha,publication,assembly,leagues,schedule},null,2));
if(!publication.pass||!assembly.pass||!Object.values(leagues).every(l=>l.pass))process.exitCode=1;
