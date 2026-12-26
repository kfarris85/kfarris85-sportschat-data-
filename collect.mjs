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
for(const [i,r] of results.entries()){
  if(r.status==='rejected') console.warn('::warning::'+keys[i]+' collection failed');
  else console.log(keys[i],r.value.events.length,r.value.observedAt);
}
const snapshot=buildSnapshot(results,keys,previous);
await mkdir('snapshots',{recursive:true});
await writeFile('snapshots/latest.tmp',JSON.stringify(snapshot,null,2));
await rename('snapshots/latest.tmp','snapshots/latest.json');
