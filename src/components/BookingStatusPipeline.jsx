import journeyContract from '../lib/bookingJourneyContract.json' with {type:'json'};
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import {quoteTotals} from '../lib/quoteTotals.mjs';
import {useState} from 'react';
import {fieldName} from '../lib/eventOrderCore.mjs';
import {bookingFieldValue} from '../lib/bookingPresentation';
import './clientBookingRequests.css';

// The data atoms one saved modification changed (before → after), under its own "Booking modified" step.
function ModifiedChanges({entry,ar}){
 const [open,setOpen]=useState(false),tr=(en,arabic)=>ar?arabic:en,changes=entry?.changes||[];
 const show=(path,value)=>{const text=value===null||value===undefined||(Array.isArray(value)&&!value.length)?'—':bookingFieldValue({},path,ar,value);return typeof text==='string'&&text?text:'—';};
 if(!changes.length)return null;
 return <span className="bsp-changes"><button type="button" className="bsp-changes-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?tr('Hide changes','إخفاء التعديلات'):`${tr('View changes','عرض التعديلات')} (${changes.length})`}</button>
  {open&&<span className="bsp-changes-list"><span className="bsp-changes-group">{changes.map(change=><span key={change.path} className="bsp-change"><b>{fieldName(change.path,ar)||change.path}</b><span className="bsp-change-from">{show(change.path,change.from)}</span><span className="bsp-change-arrow" aria-hidden="true">→</span><span className="bsp-change-to">{show(change.path,change.to)}</span></span>)}</span></span>}</span>;
}
// The steps of a booking's status, oldest first: every event that happened, in the order it happened (also used for the current status in lists).
export function bookingPipelineSteps(request={},{draft=false,ar=false,audience='admin',tr=text=>bookingText(text,ar)}={}){
  const j=request.journey||{};
  const label=key=>{const own=journeyContract.clientStages[key]||{};return audience==="client"?(ar?own.labelAr||own.label:own.label):(ar?own.adminLabelAr||own.labelAr||own.label:own.adminLabel||own.label);}; // wording from the shared contract, not from a possibly older running server
  const baseStage=request.bookingStatus||j.clientStatus;
  const history=draft?[]:(request.negotiationHistory||[]);
  const offerStep=(offer,n)=>({key:`offer-${offer.revision??n}`,label:audience==='client'?(ar?'تم إرسال العرض':'Offer sent'):(ar?'أرسل العميل عرضاً للتفاوض على السعر':'Client sent an offer to negotiate the price'),offer,at:offer.submittedAt});
  // The administrator's answer to an offer (a message, prices per item, or a refusal) is its own step right after the offer.
  const replied=offer=>Boolean(offer.reply?.message||offer.teamRepliedAt||offer.refused);
  const replyLabel=audience==='client'?(ar?'رد الفريق على عرضك':'Team’s reply to your offer'):(ar?'رد المشرف على عرض العميل':'Admin’s reply to client’s offer');
  const replyStep=(offer,n)=>({key:`reply-${offer.revision??n}`,label:replyLabel,offer,reply:true,at:offer.reply?.at||offer.teamRepliedAt||offer.resolvedAt||offer.submittedAt});
  let path;
  if(draft){
   path=[{key:'draft',label:tr('Booking draft')},...journeyContract.clientPath.map(status=>({key:status,label:label(status)}))];
  }else{
   // One-direction timeline: every step that happened stays, in the order it happened. Nothing is replaced, moved before an earlier step, or deleted: a modification, a new date confirmation or a new quote adds a step.
   const events=[];
   events.push({key:'requested',label:label('requested'),at:request.createdAt});
   const mods=request.modifications||[];
   (mods.length?mods:request.modifiedAt?[{at:request.modifiedAt,changes:[]}]:[]).forEach((entry,n)=>events.push({key:`modified-${n}`,label:ar?'تم تعديل الحجز':'Booking modified',entry,at:entry.at}));
   (request.availabilityHistory||[]).forEach((entry,n)=>{const status=entry.status==='unavailable'?'unavailable':'available';events.push({key:`${status}-h${n}`,label:label(status),at:entry.informedAt});});
   if(request.availability?.informedAt&&['available','unavailable'].includes(request.availability.status))events.push({key:request.availability.status,label:label(request.availability.status),at:request.availability.informedAt});
   // A confirmation made stale by a modification is not current any more, but its step stays.
   if(request.availabilityConfirmedAt&&!request.availability?.informedAt&&!(request.availabilityHistory||[]).some(entry=>new Date(entry.informedAt).getTime()===new Date(request.availabilityConfirmedAt).getTime()))events.push({key:'available',label:label('available'),at:request.availabilityConfirmedAt});
   // Quotes: every publication. One that answers an offer is the administrator's reply to it; the others are "Booking quote sent".
   const near=(a,b)=>Boolean(a&&b)&&Math.abs(new Date(a)-new Date(b))<15000;
   const first=history[0];
   const quotes=request.quoteHistory?.length?request.quoteHistory.map(item=>({at:item.at})):first?[{at:first.quotedAt||new Date(new Date(first.submittedAt).getTime()-1).toISOString(),noDate:!first.quotedAt},...(request.quotedAt&&new Date(request.quotedAt)>new Date(first.resolvedAt||first.submittedAt)?[{at:request.quotedAt}]:[])]:request.quotedAt?[{at:request.quotedAt}]:[];
   let firstPlain=true;
   quotes.forEach((quote,n)=>{
    const answered=history.find(offer=>near(offer.resolvedAt,quote.at));
    if(answered)events.push({...replyStep(answered,n),key:`quote-${answered.revision}`,at:quote.at,info:n===quotes.length-1&&request.total!=null?`${ar?'عرض السعر المحدّث':'Revised quote'}: ${bookingMoney(request.total,ar)}`:''});
    else{events.push({key:`quote_ready-${n}`,label:label('quote_ready'),at:quote.at,noDate:quote.noDate,info:firstPlain&&first?.quotedItems?.length?`${ar?'عرض السعر الأول':'Initial quote'}: ${bookingMoney(quoteTotals({items:first.quotedItems}).subtotal,ar)} ${ar?'قبل الضريبة':'before tax'}`:''});firstPlain=false;}
   });
   history.forEach((offer,n)=>{events.push(offerStep(offer,n));if(replied(offer)&&!quotes.some(quote=>near(offer.resolvedAt,quote.at)))events.push(replyStep(offer,n));});
   if(request.offerDeclinedAt)events.push({key:'declined-offer',label:audience==='client'?(ar?'رفضتَ العرض':'Offer declined'):(ar?'رفض العميل العرض':'Client declined the offer'),at:request.offerDeclinedAt});
   (request.withdrawalHistory||[]).forEach((entry,n)=>{events.push({key:`withdrawn-h${n}`,label:label('cancelled_by_client'),at:entry.at});events.push({key:`revived-${n}`,label:ar?'تمت إعادة فتح الحجز بنجاح بواسطة المشرف':'Booking revived successfully by admin',at:entry.revivedAt});});
   if(j.branches?.cancelled&&request.cancelledAt)events.push({key:'withdrawn',label:label('cancelled_by_client'),at:request.cancelledAt});
   const paid=(request.payments||[]).filter(p=>!p.voided&&p.paidAt).map(p=>p.paidAt).sort();
   if(['deposit_paid','booked','paid_in_full'].includes(baseStage)&&paid.length)events.push({key:'deposit_paid',label:label('deposit_paid'),at:paid[0]});
   if(['booked','paid_in_full'].includes(baseStage))events.push({key:'booked',label:label('booked'),at:request.acceptedAt||paid[0]});
   if(baseStage==='paid_in_full')events.push({key:'paid_in_full',label:label('paid_in_full'),at:paid.at(-1)});
   path=events.filter(event=>event.at).map((event,index)=>({event,index,time:new Date(event.at).getTime()})).filter(item=>Number.isFinite(item.time)).sort((x,y)=>x.time-y.time||x.index-y.index).map(item=>item.event);
  }
  return {path,history,baseStage,label};
}
export default function BookingStatusPipeline({request={},draft=false,ar=false,tr=text=>bookingText(text,ar),audience="admin",renderStepExtra,datePlacement='side'}){
  const fmt=value=>value?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'';
  const j=request.journey||{};
  const {path,history,baseStage,label}=bookingPipelineSteps(request,{draft,ar,audience,tr});
  const base=key=>key.replace(/-h?\d+$/,'');
  const lastOf=kind=>[...path].reverse().find(step=>base(step.key)===kind)?.key; // the latest step of a kind (a booking can have several quotes, date confirmations ...)
  const cancelled=null,stage=draft?'draft':path.at(-1)?.key; // a withdrawal is its own final step (below), not a branch
  const now=path.findLastIndex(step=>step.key===stage);
  if(!path.length)return null;
  const group=key=>key.startsWith('offer-')?'offer':key.startsWith('reply-')||key.startsWith('quote-')?'reply':key==='declined-offer'?'declined':base(key);
  const modifiedNote=audience==='client'?(ar?'بانتظار أن يؤكد المشرف توافر تاريخ الحجز مجدداً ويرسل لك عرض سعر جديداً.':'Waiting for the admin to accept the booking date availability again and send you a new quote.'):tr('The client modified this booking. Accept the date availability again and send a new quote.');
  // Admin-side hints under the current step (the client app shows its own wording).
  const adminHints={
    modified:modifiedNote,
    offer:tr('The client sent an offer. Review it and publish a revised quote.'),
    reply:tr('You replied to the client’s offer. Publish a revised quote when you are ready.'),
    declined:tr('The client declined the offer. The booking stays open: revise the quote, or wait for the client.'),
    requested:tr('Booking received. Confirm the requested date and time are available, or explain why they are not.'),
    unavailable:[tr('Booking date unavailable. The client is invited to book an optional meeting to discuss date and time options.'),request.availability?.reason].filter(Boolean).join(' '),
    available:tr('Booking date availability confirmed. You can now prepare and send the quote.'),
    quote_ready:tr('Booking quote sent. Waiting for the client to accept it or ask for changes.'),
    quote_accepted:tr('Quote accepted by the client. Record the deposit once you receive it.'),
    deposit_paid:tr('Deposit received. The booking is confirmed once the required deposit is covered and the date and equipment checks pass.'),
    booked:tr('Booked. The client can now plan the event.'),
    paid_in_full:tr('Paid in full. The whole quote has been received.'),
    withdrawn:tr('The client withdrew this booking. It is closed: only an administrator can revive it.'),
    revived:tr('You revived this booking. It continues from the step it was withdrawn from.'),
  }
  const clientHints={
    draft:ar?'لم يتم إرسال هذه المسودة بعد. أكمل بياناتك وأرسل طلب الحجز للانتقال إلى الخطوة التالية.':'This draft has not been submitted. Complete your details and send your booking request to move to the next stage.',
    modified:modifiedNote,
    offer:ar?'عرضك لدى الفريق. سيراجعه ويرسل عرض سعر محدّثاً.':'Your offer is with the team. They will review it and send a revised quote.',
    reply:ar?'ردّ الفريق على عرضك. راجع الرد أو أرسل عرضاً جديداً.':'The team replied to your offer. Review the reply, or send a new offer.',
    declined:ar?'رفضتَ العرض وحجزك ما زال مفتوحاً. يمكنك التفاوض على السعر أو قبول العرض لاحقاً.':'You declined the offer. Your booking stays open: you can still negotiate the price or accept the quote.',
    requested:[ar?'استلمنا طلب حجزك. يجري التحقق من التوافر.':'Your booking request was received. Availability is being checked.',tr('Khalil is reviewing your event plan. Pricing will appear here when the quote is ready.')].join(' '),
    available:ar?'تم تأكيد توافر التاريخ. يجري إعداد عرض السعر.':'Your date is available. Your quote is being prepared.',
    unavailable:request.availability?.reason||'',
    quote_ready:ar?'عرض السعر جاهز للمراجعة والقبول.':'Your quote is ready to review and accept.',
    quote_accepted:ar?'تم قبول العرض. اتبع تعليمات دفع العربون لتأكيد الحجز.':'Your quote is accepted. Follow the deposit instructions to confirm your booking.',
    booked:ar?'تم تأكيد حجزك. يمكنك الآن التخطيط لفعاليتك.':'Your booking is confirmed. You can now plan your event.',
    paid_in_full:ar?'تم دفع المبلغ بالكامل. شكراً لك!':'Your booking is paid in full. Thank you!',
    withdrawn:ar?'سحبتَ هذا الحجز وهو مغلق. يستطيع المشرف فقط إعادة فتحه.':'You withdrew this booking. It is closed: only an administrator can revive it.',
    revived:ar?'أعاد المشرف فتح حجزك. يستمر من الخطوة التي سُحب منها.':'The administrator revived your booking. It continues from the step it was withdrawn from.'
  };
  // Every step keeps its own sub text, current or not.
  const hintOf=step=>{const kind=group(step.key),table=audience==='admin'?adminHints:clientHints;return kind==='quote_ready'&&step.key===stage&&j.canRecordDeposit?table.quote_accepted:table[kind]||'';};
  // Once the booking has been modified, each step says which version it belongs to: Original, or Modified #1, #2 ... (the number of modifications made up to that step), so every edited version can be traced.
  const modifiedTimes=draft?[]:path.filter(step=>group(step.key)==='modified').map(step=>new Date(step.at).getTime()).sort((a,b)=>a-b);
  const versionOf=step=>{if(!modifiedTimes.length)return null;const time=new Date(step.at).getTime(),n=modifiedTimes.filter(item=>item<=time).length;return n?{kind:'modified',n}:{kind:'original'};};
  const quoteStepKey=lastOf(j.branches?.after),cancelStepKey=cancelled?lastOf(cancelled.afterStage):null;
  return <section className="booking-status-band" aria-label={tr('Booking status')}>
    <ol>{(draft||now<0?path:path.slice(0,now+1)).map((step,i)=>{const final=step.key==='paid_in_full'||step.key==='withdrawn',done=i<now||(i===now&&(draft?i===path.length-1:final)),here=i===now&&!done,timestamp=i<=now&&!step.noDate?fmt(step.at):'';
      const isModified=group(step.key)==='modified';
      return <li key={step.key} data-step={isModified?'modified':['offer','reply','declined'].includes(group(step.key))?'offer':group(step.key)} className={`${done?'is-done':here?'is-here':i<now?'':'is-next'}${!draft&&now>=0&&i===now&&!final?' is-open-end':''}`} aria-current={here?'step':undefined}>
        <span className="node" aria-hidden="true">{done?<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>:here?<i/>:null}</span>
        <span className="label"><span className="bsp-title">{step.label}{versionOf(step)&&<em className={`bsp-version is-${versionOf(step).kind}`}>{versionOf(step).kind==='modified'?`${ar?'معدّل':'Modified'} #${versionOf(step).n}`:(ar?'أصلي':'Original')}</em>}{step.offer?.revision!=null&&<em className="bsp-revision">{ar?'المراجعة':'Revision'} #{step.offer.revision}</em>}</span>{datePlacement==='below-title'&&timestamp&&<small className="bsp-date">{timestamp}</small>}{isModified&&<small className="bsp-sub">{modifiedNote}</small>}{hintOf(step)&&!isModified&&<small className="bsp-hint">{hintOf(step)}</small>}{step.entry&&<ModifiedChanges entry={step.entry} ar={ar}/>}{step.info&&<small className="bsp-offer">{step.info}</small>}{step.reply&&<small className="bsp-offer">{step.offer.refused?(ar?'رُفض العرض':'The offer was refused'):''}{step.offer.refused&&step.offer.reply?.message?' · ':''}{step.offer.reply?.message||''}{step.offer.teamPrices&&!step.offer.refused?`${step.offer.reply?.message?' · ':''}${ar?'أسعار مقترحة لكل بند':'Reply prices for the items'}`:''}</small>}{step.offer&&!step.reply&&<small className="bsp-offer">{bookingMoney(quoteTotals({items:step.offer.items||[]}).subtotal,ar)}{step.offer.message?` · ${step.offer.message}`:''}{step.offer.refused?` · ${ar?'رُفض العرض':'Refused by the team'}`:''}</small>}{renderStepExtra?.(step.key,i,now)}{(()=>{const decisions=step.key===quoteStepKey?j.branches.decisions.filter(item=>item.reached&&!(item.status==='best_offer_requested'&&history.length)):[],cancel=cancelled&&step.key===cancelStepKey?cancelled:null;
          const dates={quote_accepted:request.acceptedAt,best_offer_requested:request.changeRequestedAt,cancelled_by_client:request.cancelledAt};
          const branchLabel=item=>ar?item.labelAr:audience==='client'?item.label:item.adminLabel||item.label;
          return decisions.length||cancel?<ul className="dashboard-status-modifications bsp-branches">{decisions.map(item=><li key={item.status} className={item.reached?'':'is-pending'}><b>{branchLabel(item)}</b>{item.reached&&fmt(dates[item.status])&&<small>{fmt(dates[item.status])}</small>}</li>)}{cancel&&<li className="is-cancel"><b>{branchLabel(cancel)}</b>{fmt(dates[cancel.status])&&<small>{fmt(dates[cancel.status])}</small>}</li>}</ul>:null;})()}</span>{datePlacement==='side'&&<span className="bsp-side">{timestamp&&<small className="bsp-date">{timestamp}</small>}</span>}</li>;}).reverse()}</ol></section>;
}
