import {validFeedTimes} from './calendar.mjs';

const nonempty=value=>typeof value==='string'&&value.trim().length>0;
function validTeam(team){
  return nonempty(team?.id)&&nonempty(team.name)&&typeof team.home==='boolean'&&
    (team.score===null||(Number.isSafeInteger(team.score)&&team.score>=0));
}

// A recent timestamp alone cannot make a rejected scoreboard useful.
export function usableFeed(feed,now){
  if(!validFeedTimes(feed,now))return false;
  const alternative=feed.source==='BALLDONTLIE';
  if(alternative ? feed.league!=='NBA'||!feed.day : feed.source!=null&&feed.source!=='ESPN')return false;
  const seen=new Set();
  for(const game of feed.events){
    if(game.league!==feed.league||!nonempty(game.id)||seen.has(game.id))return false;
    seen.add(game.id);
    if(!Array.isArray(game.teams)||game.teams.length!==2)return false;
    const [a,b]=game.teams;
    if(!validTeam(a)||!validTeam(b)||a.id===b.id||a.home===b.home)return false;
    const ids=[game.id,a.id,b.id];
    if(alternative){
      if(game.source!==feed.source||!ids.every(id=>/^bdl:[1-9]\d*$/.test(id)))return false;
    }else if(ids.some(id=>id.startsWith('bdl:'))||
      (game.source!=null&&!['ESPN','ESPN direct','ESPN snapshot'].includes(game.source)))return false;
  }
  return true;
}
