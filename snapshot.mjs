import {usableFeed} from './feed.mjs';
import {instant} from './calendar.mjs';
function sourceTime(feed) {
  const observed=instant(feed?.observedAt);
  return Math.min(observed,instant(feed?.responseAt??feed?.observedAt));
}

export function buildSnapshot(results, keys, previous, now=new Date()) {
  const feeds=results.map((result,i)=>{
    const league=keys[i];
    const matches=previous?.schemaVersion===1 && Array.isArray(previous.feeds)
      ?previous.feeds.filter(f=>f?.league===league):[];
    const old=matches.length===1 && matches[0].ok===true?matches[0]:null;
    const age=now-sourceTime(old);
    const usable=age>=0 && age<86400000 && usableFeed(old,now.getTime());
    const fresh=result.status==='fulfilled'?result.value:null;
    // HTTP Date has second precision. Never order two different Eastern slates
    // against one another, even when a new day has no games.
    const older=usable && fresh?.responseAt!=null && old.day===fresh.day &&
      Math.floor(sourceTime(fresh)/1000)<Math.floor(sourceTime(old)/1000);
    if(fresh&&!older) return {...fresh,ok:true};
    if(usable)
      return {...old,retained:true,error:older?'Older provider response':'Refresh failed'};
    return {league,ok:false,error:'Feed unavailable',events:[]};
  });
  if(!feeds.some(feed=>feed.ok&&!feed.retained)) throw Error('All feeds failed, retaining snapshot');
  return {schemaVersion:1,generatedAt:now.toISOString(),feeds};
}
