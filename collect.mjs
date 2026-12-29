import {easternDay} from './calendar.mjs';
import {mkdir,writeFile,rename,readFile} from 'node:fs/promises';
import {leagues,fetchLeague} from './provider.mjs';
import {buildSnapshot} from './snapshot.mjs';

const keys=Object.keys(leagues);
const previous=await readFile('snapshots/latest.json','utf8').then(JSON.parse).catch(error=>{
  if(error.code!=='ENOENT') throw error;
});
const day=easternDay();
const results=await Promise.allSettled(keys.map(key=>fetchLeague(key,day)));
const snapshot=buildSnapshot(results,keys,previous);
for(const feed of snapshot.feeds){
  if(!feed.ok||feed.retained) console.warn('::warning::'+feed.league+' '+feed.error);
  if(feed.ok) console.log(feed.league,feed.retained?'retained':'accepted',
    feed.events.length,feed.observedAt,feed.responseAt??'HTTP Date unavailable');
}
await mkdir('snapshots',{recursive:true});
await writeFile('snapshots/latest.tmp',JSON.stringify(snapshot,null,2));
await rename('snapshots/latest.tmp','snapshots/latest.json');
