const CLOSED_STATUSES=new Set(['cancelled','expired','completed','closed']);
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const TIME=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
// Compare event wall-clock times in Toronto, including events that finish after midnight.
export function isPastBooking(request,now=new Date()){
 if(CLOSED_STATUSES.has(request.status))return true;
 const event=request.order?.event||request.event||{},date=event.date||event.eventDate;
 if(!DATE.test(date||'')||!Number.isFinite(Date.parse(`${date}T12:00:00Z`)))return false;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(part=>[part.type,part.value]));
 const today=`${parts.year}-${parts.month}-${parts.day}`,clock=`${parts.hour}:${parts.minute}`;
 if(!TIME.test(event.endTime||''))return date<today;
 const overnight=TIME.test(event.startTime||'')&&event.endTime<=event.startTime;
 const endDate=overnight?new Date(Date.parse(`${date}T12:00:00Z`)+86400000).toISOString().slice(0,10):date;
 return `${endDate}T${event.endTime}`<=`${today}T${clock}`;
}
export function splitBookingHistory(requests,now=new Date()){
 const active=[],past=[];
 for(const request of requests)(isPastBooking(request,now)?past:active).push(request);
 return {active,past};
}
