// Clients answer host calls; they never initiate calls or receive new calls from
// camera renegotiation. Reopening an idle panel must not replay media updates.
export function canStartMeetingCall(info,now=Date.now()){
 const appointment=info?.appointment;
 return info?.role==='host'&&Boolean(appointment)&&now>=new Date(appointment.start).getTime()-30*60000&&now<=new Date(appointment.start).getTime()+(appointment.durationMin||30)*60000;
}
export function meetingOfferAction({role,state,hasPeer,renegotiate}){
 if(renegotiate)return hasPeer&&['active','connecting'].includes(state)?'renegotiate':'ignore';
 return role==='guest'&&state==='idle'?'incoming':'ignore';
}

export function meetingPresenceVisible(appointment,now=Date.now()){
 if(!appointment)return false;
 const start=new Date(appointment.start).getTime(),end=start+(appointment.durationMin||30)*60000;
 return Number.isFinite(start)&&now>=start&&now<=end;
}
