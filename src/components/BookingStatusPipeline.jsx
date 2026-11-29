import journeyContract from '../lib/bookingJourneyContract.json' with {type:'json'};
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import {quoteTotals} from '../lib/quoteTotals.mjs';
import {useState} from 'react';
import {fieldName} from '../lib/eventOrderCore.mjs';
import {bookingFieldValue} from '../lib/bookingPresentation';
import './clientBookingRequests.css';

const stageTime = (request, key) => {
  const paid = (request.payments || []).filter((p) => !p.voided && p.paidAt).map((p) => p.paidAt).sort().at(-1);
  return { requested: request.createdAt, available: request.availabilityAcceptedAt || request.availability?.informedAt, unavailable: request.availability?.informedAt, quote_ready: request.quotedAt, deposit_paid: paid, paid_in_full: paid, booked: request.acceptedAt, modified: request.modifiedAt }[key] || '';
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
  // The client's offers are real steps: an answered offer sits before the revised quote it led to, the open one right after the quote it answers.
  const history=draft?[]:(request.negotiationHistory||[]),openOffer=!draft&&request.negotiation&&!request.negotiation.resolvedAt?request.negotiation:null;
  const offerStep=(offer,n)=>({key:`offer-${offer.revision??n}`,label:audience==='client'?(ar?'تم إرسال العرض':'Offer sent'):(ar?'أرسل العميل عرضاً للتفاوض على السعر':'Client sent an offer to negotiate the price'),offer});
  // The administrator's answer to an offer (a message, prices per item, or a refusal) is its own step right after the offer.
  const replied=offer=>Boolean(offer.reply?.message||offer.teamRepliedAt||offer.refused);
  const replyStep=(offer,n)=>({key:`reply-${offer.revision??n}`,label:audience==='client'?(ar?'رد الفريق على عرضك':'Team’s reply to your offer'):(ar?'رد المشرف على عرض العميل':'Admin’s reply to client’s offer'),offer,reply:true});
  const offerSteps=(offer,n)=>[offerStep(offer,n),...(replied(offer)?[replyStep(offer,n)]:[])];
  // Timeline after the first quote, in the order it happened: the initial quote stays where it was sent (right after the date confirmation), then each offer, the team's reply, and the revised quote that followed.
  const quoteAt=path.findIndex(step=>step.key==='quote_ready'),quoteLabel=quoteAt>=0?path[quoteAt].label:'';
  const chain=[];
  history.forEach((offer,n)=>{
   const isOpen=openOffer&&offer.revision===openOffer.revision,next=history[n+1];
   const revised=!isOpen&&Boolean(next||(request.quotedAt&&new Date(request.quotedAt)>new Date(offer.resolvedAt||offer.submittedAt)));
   chain.push(offerStep(offer,n));
   // The revised quote the team publishes after an offer IS the administrator's reply to it; otherwise an explicit reply (message, item prices, refusal) is the reply step.
   if(revised)chain.push({...replyStep(offer,n),key:`quote-${n}`,at:next?.quotedAt||(next?'':request.quotedAt),info:!next&&request.total!=null?`${ar?'عرض السعر المحدّث':'Revised quote'}: ${bookingMoney(request.total,ar)}`:''});
   else if(replied(offer))chain.push(replyStep(offer,n));
  });
  // The client declined the offer: the booking stays open and the decline is its own step.
  const declinedOffer=!draft&&request.offerDeclinedAt?{key:'declined-offer',label:audience==='client'?(ar?'رفضتَ العرض':'Offer declined'):(ar?'رفض العميل العرض':'Client declined the offer'),at:request.offerDeclinedAt}:null;
  if(declinedOffer)chain.push(declinedOffer);
  if(quoteAt>=0&&(history.length||declinedOffer)){if(history.length){path[quoteAt].at=request.quoteHistory?.[0]?.at||history[0]?.quotedAt||'';path[quoteAt].info=history[0]?.quotedItems?.length?`${ar?'عرض السعر الأول':'Initial quote'}: ${bookingMoney(quoteTotals({items:history[0].quotedItems}).subtotal,ar)} ${ar?'قبل الضريبة':'before tax'}`:(ar?'عرض السعر الأول':'Initial quote');} path.splice(quoteAt+1,0,...chain);}
  // One rule: the steps run in the order they happened. A step with a time is placed by it; one without (not reached yet, or its time unknown) keeps its place after the step before it.
  if(!draft){
   const own=step=>{const value=step.at!==undefined?step.at:step.reply&&step.offer?(step.offer.reply?.at||step.offer.teamRepliedAt||step.offer.resolvedAt||step.offer.submittedAt):step.offer?.submittedAt?step.offer.submittedAt:step.entry?.at||stageTime(request,step.key);const time=value?new Date(value).getTime():NaN;return Number.isFinite(time)?time:null;};
   const times=path.map(own),lastTimed=times.reduce((found,time,index)=>time!==null?index:found,-1); // steps after the last timed one are not reached yet: they stay at the end
   let last=0;const timed=path.map((step,index)=>{if(times[index]!==null)last=times[index];return {step,index,time:times[index]??(index>lastTimed?Infinity:last)};});
   timed.sort((x,y)=>(x.time===y.time?0:x.time<y.time?-1:1)||x.index-y.index);
   path.splice(0,path.length,...timed.map(item=>item.step));
  }
  // The current step is the latest of the offer / reply / decline steps in time (after the order above), so a newer revision is never cut off.
  const chainKeys=new Set(chain.map(step=>step.key)),lastAfter=[...path].reverse().find(step=>chainKeys.has(step.key));
  const cancelled=j.branches?.cancelled,stage=draft?'draft':cancelled?cancelled.afterStage:lastAfter&&(request.bookingStatus||j.clientStatus)==='quote_ready'?lastAfter.key:editedPending?`modified-${entries.length-1}`:request.bookingStatus||j.clientStatus; // the real, stored booking status (an edit adds the step "Booking modified")
  const now=path.findIndex(step=>step.key===stage);
  if(!path.length)return null;
  // Admin-side hints under the current step (the client app shows its own wording).
  const adminHint={
    modified:tr('The client edited this booking. Review the changes and confirm that the date and time are still available.'),
    offer:tr('The client sent an offer. Review it and publish a revised quote.'),
    reply:tr('You replied to the client’s offer. Publish a revised quote when you are ready.'),
    declined:tr('The client declined the offer. The booking stays open: revise the quote, or wait for the client.'),
    requested:tr('Booking received. Confirm the requested date and time are available, or explain why they are not.'),
    unavailable:[tr('Booking date unavailable. The client is invited to book an optional meeting to discuss date and time options.'),request.availability?.reason].filter(Boolean).join(' '),
    available:tr('Booking date availability confirmed. You can now prepare and send the quote.'),
    quote_ready:j.canRecordDeposit?tr('Quote accepted by the client. Record the deposit once you receive it.'):tr('Booking quote sent. Waiting for the client to accept it or ask for changes.'),
    deposit_paid:tr('Deposit received. The booking is confirmed once the required deposit is covered and the date and equipment checks pass.'),
    booked:tr('Booked. The client can now plan the event.'),
    paid_in_full:tr('Paid in full. The whole quote has been received.'),
  }[stage.startsWith('modified')?'modified':stage.startsWith('offer-')?'offer':stage.startsWith('reply-')?'reply':stage.startsWith('quote-')?'quote_ready':stage==='declined-offer'?'declined':stage]||''
  const hint=audience==='admin'?adminHint:({
    draft:ar?'لم يتم إرسال هذه المسودة بعد. أكمل بياناتك وأرسل طلب الحجز للانتقال إلى الخطوة التالية.':'This draft has not been submitted. Complete your details and send your booking request to move to the next stage.',
    modified:ar?'أرسلنا تعديلاتك. تتم مراجعتها وإعادة التحقق من التوافر.':'Your changes were sent. Khalil is reviewing them and will check availability again.',
    offer:ar?'عرضك لدى الفريق. سيراجعه ويرسل عرض سعر محدّثاً.':'Your offer is with the team. They will review it and send a revised quote.',
    reply:ar?'ردّ الفريق على عرضك. راجع الرد أو أرسل عرضاً جديداً.':'The team replied to your offer. Review the reply, or send a new offer.',
    declined:ar?'رفضتَ العرض وحجزك ما زال مفتوحاً. يمكنك التفاوض على السعر أو قبول العرض لاحقاً.':'You declined the offer. Your booking stays open: you can still negotiate the price or accept the quote.',
    requested:[ar?'استلمنا طلب حجزك. يجري التحقق من التوافر.':'Your booking request was received. Availability is being checked.',tr('Khalil is reviewing your event plan. Pricing will appear here when the quote is ready.')].join(' '),
    available:ar?'تم تأكيد توافر التاريخ. يجري إعداد عرض السعر.':'Your date is available. Your quote is being prepared.',
    unavailable:request.availability?.reason||'',
    quote_ready:j.canRecordDeposit?(ar?'تم قبول العرض. اتبع تعليمات دفع العربون لتأكيد الحجز.':'Your quote is accepted. Follow the deposit instructions to confirm your booking.'):(ar?'عرض السعر جاهز للمراجعة والقبول.':'Your quote is ready to review and accept.'),
    booked:ar?'تم تأكيد حجزك. يمكنك الآن التخطيط لفعاليتك.':'Your booking is confirmed. You can now plan your event.',
    paid_in_full:ar?'تم دفع المبلغ بالكامل. شكراً لك!':'Your booking is paid in full. Thank you!'
  }[stage.startsWith('modified')?'modified':stage.startsWith('offer-')?'offer':stage.startsWith('reply-')?'reply':stage.startsWith('quote-')?'quote_ready':stage==='declined-offer'?'declined':stage]||'');
  return <section className="booking-status-band" aria-label={tr('Booking status')}>{audience!=="client"&&<h4>{tr('Booking status')}</h4>}
    <ol>{(draft||now<0?path:path.slice(0,now+1)).map((step,i)=>{const last=i===path.length-1,done=i<now||(i===now&&last),here=i===now&&!done,timestamp=i<=now?(step.at!==undefined?(step.at?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(step.at)):''):step.reply&&step.offer?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(step.offer.reply?.at||step.offer.teamRepliedAt||step.offer.resolvedAt||step.offer.submittedAt)):step.offer?.submittedAt?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(step.offer.submittedAt)):step.entry?.at?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(step.entry.at)):when(step.key)):'';
      return <li key={step.key} data-step={step.key.startsWith('modified')?'modified':step.key.startsWith('offer-')||step.key.startsWith('reply-')||step.key==='declined-offer'?'offer':step.key.startsWith('quote-')?'quote_ready':step.key} className={`${done?'is-done':here?'is-here':i<now?'':'is-next'}${!draft&&now>=0&&i===now&&i<path.length-1?' is-open-end':''}`} aria-current={here?'step':undefined}>
        <span className="node" aria-hidden="true">{done?<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>:here?<i/>:null}</span>
        <span className="label">{step.label}{step.offer?.revision!=null&&<em className="bsp-revision">{ar?'المراجعة':'Revision'} {step.offer.revision}</em>}{datePlacement==='below-title'&&timestamp&&<small className="bsp-date">{timestamp}</small>}{here&&hint&&<small>{hint}</small>}{step.entry&&<ModifiedChanges entry={step.entry} ar={ar}/>}{step.info&&<small className="bsp-offer">{step.info}</small>}{step.reply&&<small className="bsp-offer">{step.offer.refused?(ar?'رُفض العرض':'The offer was refused'):''}{step.offer.refused&&step.offer.reply?.message?' · ':''}{step.offer.reply?.message||''}{step.offer.teamPrices&&!step.offer.refused?`${step.offer.reply?.message?' · ':''}${ar?'أسعار مقترحة لكل بند':'Reply prices for the items'}`:''}</small>}{step.offer&&!step.reply&&<small className="bsp-offer">{bookingMoney(quoteTotals({items:step.offer.items||[]}).subtotal,ar)}{step.offer.message?` · ${step.offer.message}`:''}{step.offer.refused?` · ${ar?'رُفض العرض':'Refused by the team'}`:''}</small>}{renderStepExtra?.(step.key,i,now)}{(()=>{const decisions=step.key===j.branches?.after?j.branches.decisions.filter(item=>item.reached&&!(item.status==='best_offer_requested'&&history.length)):[],cancel=cancelled&&step.key===cancelled.afterStage?cancelled:null;
          const dates={quote_accepted:request.acceptedAt,best_offer_requested:request.changeRequestedAt,cancelled_by_client:request.cancelledAt};
          const label=item=>ar?item.labelAr:audience==='client'?item.label:item.adminLabel||item.label,fmt=v=>v?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(v)):'';
          return decisions.length||cancel?<ul className="dashboard-status-modifications bsp-branches">{decisions.map(item=><li key={item.status} className={item.reached?'':'is-pending'}><b>{label(item)}</b>{item.reached&&fmt(dates[item.status])&&<small>{fmt(dates[item.status])}</small>}</li>)}{cancel&&<li className="is-cancel"><b>{label(cancel)}</b>{fmt(dates[cancel.status])&&<small>{fmt(dates[cancel.status])}</small>}</li>}</ul>:null;})()}</span>{datePlacement==='side'&&<span className="bsp-side">{timestamp&&<small className="bsp-date">{timestamp}</small>}</span>}</li>;}).reverse()}</ol></section>;
}

