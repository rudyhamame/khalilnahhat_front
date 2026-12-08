import contract from './bookingJourneyContract.json' with {type:'json'};
import {createBookingWorkflow} from './bookingWorkflowCore.mjs';
import {quoteTotals} from './quoteTotals.mjs';
const workflow=createBookingWorkflow(contract,{quoteTotals});
export const bookingWorkflowState=(request,options)=>workflow.state(request,options);
const fallbackStage=request=>workflow.stageOf(request);
export function bookingStatusLabel(request,ar=false){
 const definition=contract.statuses[request.status],stage=request.journey?.clientStatus||fallbackStage(request),display=contract.clientStages?.[stage]||definition;
 return (ar?display?.labelAr:display?.label)||request.journey?.label||request.status||'';
}
// The administrator's own wording for each stage (e.g. "Booking received" where the client sees "Booking requested").
export function adminStatusLabel(request,ar=false){
 const definition=contract.statuses[request.status],stage=request.bookingStatus||request.journey?.clientStatus||fallbackStage(request),display=contract.clientStages?.[stage]||definition;
 return (ar?display?.adminLabelAr||display?.labelAr:display?.adminLabel||display?.label)||request.journey?.label||request.status||'';
}
export function clientBookingJourney(request,ar=false){
 const definition=contract.statuses[request.status],stage=request.journey?.clientStatus||fallbackStage(request),display=contract.clientStages?.[stage];
 const facts=Object.fromEntries(Object.keys(contract.facts).map(key=>[key,definition?.facts.includes(key)||false]));
 const path=display?contract.clientPath.map(key=>key==='available'&&stage==='unavailable'?'unavailable':key==='requested'&&stage==='modified'?'modified':key).map(key=>({status:key,...contract.clientStages[key]})):[];
 const policy=workflow.state(request);
 const journey={...facts,label:display?.label||definition?.label||'Status unavailable',step:display?.step??null,clientNext:display?.clientNext||definition?.clientNext||'none',path,clientStatus:stage,canDiscussAvailability:stage==='unavailable',...request.journey,canNegotiate:false,canReportDeposit:policy.canReportDeposit,quoteExpired:policy.expired,clientCancellable:policy.clientCancellable,depositLocked:policy.depositLocked,canScheduleMeeting:policy.canScheduleMeeting,canPublishQuote:policy.canPublishQuote,meetingCompleted:policy.meetingCompleted,hasPayments:policy.hasPayments};
 const modified=stage==='modified',base=modified?(request.journey?.previousClientStatus||'requested'):stage;
 // A client edit is not a status of its own for the client: the booking keeps its own status and shows "Booking modified" as a sub-step of it.
 const shown=modified?{...journey,clientStatus:base,path:contract.clientPath.map(key=>({status:key,...contract.clientStages[key]})),step:contract.clientStages[base]?.step??journey.step}:journey;
 return {...shown,modified,modificationCount:request.modificationCount||0,label:bookingStatusLabel({...request,journey:shown},ar),path:shown.path.map(entry=>({...entry,label:ar?(contract.clientStages[entry.status]?.labelAr||entry.labelAr||entry.label):entry.label}))};
}
