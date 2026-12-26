const eastern=new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'
});
export const easternDay=(date=new Date())=>eastern.format(date);
