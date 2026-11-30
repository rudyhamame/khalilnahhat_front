import contract from './bookingJourneyContract.json' with {type:'json'};
// API stage labels are distinct from internal acceptance/payment states.
function fallbackStage(request,definition){
 if(!definition?.facts.length)return null;
 if(definition.facts.includes('isBooked'))return 'booked';
 if((request.payments||[]).some(payment=>!payment.voided&&payment.amountCents>0))return 'deposit_paid';
 if(definition.facts.includes('canRecordDeposit'))return request.depositSentAt?'deposit_sent':'quote_accepted';
 if(definition.facts.includes('showsPrices'))return 'quote_ready';
 if(request.availability?.status==='unavailable')return 'unavailable';
 if(request.availability?.status==='available'||request.availabilityAcceptedAt)return 'available';
 return 'requested';
}
export function bookingStatusLabel(request,ar=false){
 const definition=contract.statuses[request.status],stage=request.journey?.clientStatus||fallbackStage(request,definition),display=contract.clientStages?.[stage]||definition;
 return (ar?display?.labelAr:display?.label)||request.journey?.label||request.status||'';
}
// The administrator's own wording for each stage (e.g. "Booking received" where the client sees "Booking requested").
export function adminStatusLabel(request,ar=false){
 const definition=contract.statuses[request.status],stage=request.bookingStatus||request.journey?.clientStatus||fallbackStage(request,definition),display=contract.clientStages?.[stage]||definition;
 return (ar?display?.adminLabelAr||display?.labelAr:display?.adminLabel||display?.label)||request.journey?.label||request.status||'';
}
export function clientBookingJourney(request,ar=false){
 const definition=contract.statuses[request.status],stage=request.journey?.clientStatus||fallbackStage(request,definition),display=contract.clientStages?.[stage];
 const facts=Object.fromEntries(Object.keys(contract.facts).map(key=>[key,definition?.facts.includes(key)||false]));
 const path=display?contract.clientPath.map(key=>key==='available'&&stage==='unavailable'?'unavailable':key==='requested'&&stage==='modified'?'modified':key).map(key=>({status:key,...contract.clientStages[key]})):[];
 const journey={...facts,label:display?.label||definition?.label||'Status unavailable',step:display?.step??null,clientNext:display?.clientNext||definition?.clientNext||'none',path,clientStatus:stage,canDiscussAvailability:stage==='unavailable',...request.journey};
 const modified=stage==='modified',base=modified?(request.journey?.previousClientStatus||'requested'):stage;
 // A client edit is not a status of its own for the client: the booking keeps its own status and shows "Booking modified" as a sub-step of it.
 const shown=modified?{...journey,clientStatus:base,path:contract.clientPath.map(key=>({status:key,...contract.clientStages[key]})),step:contract.clientStages[base]?.step??journey.step}:journey;
 return {...shown,modified,modificationCount:request.modificationCount||0,label:bookingStatusLabel({...request,journey:shown},ar),path:shown.path.map(entry=>({...entry,label:ar?(contract.clientStages[entry.status]?.labelAr||entry.labelAr||entry.label):entry.label}))};
}
