const eastern=new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'
});
export const easternDay=(date=new Date())=>eastern.format(date);
// A zone-less time would be interpreted in the collector's host time zone.
function validTime(t){
 if(typeof t!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(t))return false;
 if(!Number.isFinite(Date.parse(t)))return false;
 // Date.parse silently rolls some impossible calendar dates into the next month.
 const date=t.slice(0,10);
 return new Date(date+'T00:00:00Z').toISOString().startsWith(date);
}
export const instant=t=>validTime(t)?Date.parse(t):NaN;

// Check the feed's own date, not today's. A retained late game can still
// belong to yesterday. Legacy undated snapshots are filtered by the client.
export function validFeedTimes(feed,now){
  const observed=instant(feed?.observedAt);
  const response=instant(feed?.responseAt??feed?.observedAt);
  if(!Number.isFinite(observed)||observed>now+60000||
     !Number.isFinite(response)||response>observed+60000)return false;
  return Array.isArray(feed.events)&&feed.events.every(game=>{
    const start=instant(game?.start);
    return Number.isFinite(start)&&(feed.day===undefined||easternDay(start)===feed.day);
  });
}
