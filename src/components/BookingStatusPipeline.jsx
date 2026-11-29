import journeyContract from '../lib/bookingJourneyContract.json' with {type:'json'};
import {bookingText,bookingLocale} from '../lib/bookingUiText';
import {useState} from 'react';
import {fieldName} from '../lib/eventOrderCore.mjs';
import {bookingFieldValue} from '../lib/bookingPresentation';
import './clientBookingRequests.css';

const stageTime = (request, key) => {
  const paid = (request.payments || []).filter((p) => !p.voided && p.paidAt).map((p) => p.paidAt).sort().at(-1);
  return { requested: request.createdAt, available: request.availabilityAcceptedAt || request.availability?.informedAt, unavailable: request.availability?.informedAt, quote_ready: request.quotedAt, deposit_paid: paid, booked: request.acceptedAt, modified: request.modifiedAt }[key] || '';
};
// The data atoms one saved modification changed (before → after), under its own "Booking modified" step.
function ModifiedChanges({entry,ar}){
 const [open,setOpen]=useState(false),tr=(en,arabic)=>ar?arabic:en,changes=entry?.changes||[];
 const show=(path,value)=>{const text=value===null||value===undefined||(Array.isArray(value)&&!value.length)?'—':bookingFieldValue({},path,ar,value);return typeof text==='string'&&text?text:'—';};
 if(!changes.length)return null;
 return <span className="bsp-changes"><button type="button" className="bsp-changes-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?tr('Hide changes','إخفاء التعديلات'):`${tr('View changes','عرض التعديلات')} (${changes.length})`}</button>
  {open&&<span className="bsp-changes-list"><span className="bsp-changes-group">{changes.map(change=><span key={change.path} className="bsp-change"><b>{fieldName(change.path,ar)||change.path}</b><span className="bsp-change-from">{show(change.path,change.from)}</span><span className="bsp-change-arrow" aria-hidden="true">→</span><span className="bsp-change-to">{show(change.path,change.to)}</span></span>)}</span></span>}</span>;
}
export default function BookingStatusPipeline({request={},draft=false,ar=false,tr=text=>bookingText(text,ar),audience="admin",renderStepExtra,datePlacement='side'}){
  const when=key=>{const value=stageTime(request,key);return value?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'';};
  const j=request.journey||{};
  const stages=draft?[{status:'draft',label:tr('Booking draft'),labelAr:'مسودة الحجز'},...journeyContract.clientPath.map(status=>({status,...journeyContract.clientStages[status]}))]:j.path||[];
  const baseStage=request.bookingStatus||j.clientStatus,editedPending=!draft&&Boolean(request.modifiedAt)&&baseStage==='requested'; // edited by the client and not yet acted on by the team
  const saved=draft?[]:(request.modifications||[]).filter(entry=>!entry.undone),entries=saved.length?saved:editedPending?[{at:request.modifiedAt,changes:[]}]:[]; // one "Booking modified" step per saved Update booking
  const path=stages.map(step=>{const own=journeyContract.clientStages[step.status]||step; return {key:step.status,label:audience==="client"?(ar?own.labelAr||own.label:own.label):(ar?own.adminLabelAr||own.labelAr||own.label:own.adminLabel||own.label)};}); // wording from the shared contract, not from a possibly older running server
  if(entries.length){const at=path.findIndex(step=>step.key==='requested');if(at>=0)path.splice(at+1,0,...entries.map((entry,n)=>({key:`modified-${n}`,label:ar?'تم تعديل الحجز':'Booking modified',entry})));}
  const cancelled=j.branches?.cancelled,stage=draft?'draft':cancelled?cancelled.afterStage:editedPending?`modified-${entries.length-1}`:request.bookingStatus||j.clientStatus; // the real, stored booking status (an edit adds the step "Booking modified")
  const now=path.findIndex(step=>step.key===stage);
  if(!path.length)return null;
  // Admin-side hints under the current step (the client app shows its own wording).
  const adminHint={
    modified:tr('The client edited this booking. Review the changes and confirm that the date and time are still available.'),
    requested:tr('Booking received. Confirm the requested date and time are available, or explain why they are not.'),
    unavailable:[tr('Booking date unavailable. The client is invited to book an optional meeting to discuss date and time options.'),request.availability?.reason].filter(Boolean).join(' '),
    available:tr('Booking date availability confirmed. You can now prepare and send the quote.'),
    quote_ready:j.canRecordDeposit?tr('Quote accepted by the client. Record the deposit once you receive it.'):tr('Booking quote sent. Waiting for the client to accept it or ask for changes.'),
    deposit_paid:tr('Deposit received. The booking is confirmed once the required deposit is covered and the date and equipment checks pass.'),
    booked:tr('Booked. The client can now plan the event.'),
  }[stage.startsWith('modified')?'modified':stage]||''
  const hint=audience==='admin'?adminHint:({
    draft:ar?'لم يتم إرسال هذه المسودة بعد. أكمل بياناتك وأرسل طلب الحجز للانتقال إلى الخطوة التالية.':'This draft has not been submitted. Complete your details and send your booking request to move to the next stage.',
    modified:ar?'أرسلنا تعديلاتك. تتم مراجعتها وإعادة التحقق من التوافر.':'Your changes were sent. Khalil is reviewing them and will check availability again.',
    requested:[ar?'استلمنا طلب حجزك. يجري التحقق من التوافر.':'Your booking request was received. Availability is being checked.',tr('Khalil is reviewing your event plan. Pricing will appear here when the quote is ready.')].join(' '),
    available:ar?'تم تأكيد توافر التاريخ. يجري إعداد عرض السعر.':'Your date is available. Your quote is being prepared.',
    unavailable:request.availability?.reason||'',
    quote_ready:j.canRecordDeposit?(ar?'تم قبول العرض. اتبع تعليمات دفع العربون لتأكيد الحجز.':'Your quote is accepted. Follow the deposit instructions to confirm your booking.'):(ar?'عرض السعر جاهز للمراجعة والقبول.':'Your quote is ready to review and accept.'),
    booked:ar?'تم تأكيد حجزك. يمكنك الآن التخطيط لفعاليتك.':'Your booking is confirmed. You can now plan your event.'
  }[stage.startsWith('modified')?'modified':stage]||'');
  return <section className="booking-status-band" aria-label={tr('Booking status')}>{audience!=="client"&&<h4>{tr('Booking status')}</h4>}
    <ol>{(draft||now<0?path:path.slice(0,now+1)).map((step,i)=>{const last=i===path.length-1,done=i<now||(i===now&&last),here=i===now&&!done,timestamp=i<=now?(step.entry?.at?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(step.entry.at)):when(step.key)):'';
      return <li key={step.key} data-step={step.key.startsWith('modified')?'modified':step.key} className={`${done?'is-done':here?'is-here':i<now?'':'is-next'}${!draft&&now>=0&&i===now&&i<path.length-1?' is-open-end':''}`} aria-current={here?'step':undefined}>
        <span className="node" aria-hidden="true">{done?<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>:here?<i/>:null}</span>
        <span className="label">{step.label}{datePlacement==='below-title'&&timestamp&&<small className="bsp-date">{timestamp}</small>}{here&&hint&&<small>{hint}</small>}{step.entry&&<ModifiedChanges entry={step.entry} ar={ar}/>}{renderStepExtra?.(step.key,i,now)}{(()=>{const decisions=step.key===j.branches?.after?j.branches.decisions.filter(item=>item.reached):[],cancel=cancelled&&step.key===cancelled.afterStage?cancelled:null;
          const dates={quote_accepted:request.acceptedAt,best_offer_requested:request.changeRequestedAt,cancelled_by_client:request.cancelledAt};
          const label=item=>ar?item.labelAr:audience==='client'?item.label:item.adminLabel||item.label,fmt=v=>v?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(v)):'';
          return decisions.length||cancel?<ul className="dashboard-status-modifications bsp-branches">{decisions.map(item=><li key={item.status} className={item.reached?'':'is-pending'}><b>{label(item)}</b>{item.reached&&fmt(dates[item.status])&&<small>{fmt(dates[item.status])}</small>}</li>)}{cancel&&<li className="is-cancel"><b>{label(cancel)}</b>{fmt(dates[cancel.status])&&<small>{fmt(dates[cancel.status])}</small>}</li>}</ul>:null;})()}</span>{datePlacement==='side'&&<span className="bsp-side">{timestamp&&<small className="bsp-date">{timestamp}</small>}</span>}</li>;}).reverse()}</ol></section>;
}

