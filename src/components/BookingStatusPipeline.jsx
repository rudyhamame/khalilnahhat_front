import journeyContract from '../lib/bookingJourneyContract.json' with {type:'json'};
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import {quoteTotals} from '../lib/quoteTotals.mjs';
import {useState} from 'react';
import {adminUndoStage} from '../lib/adminBookingUndo';
import {RotateCcw} from 'lucide-react';
import {FileText,Image as ImageIcon,ChevronDown} from 'lucide-react';
import {fieldName} from '../lib/eventOrderCore.mjs';
import {bookingFieldValue} from '../lib/bookingPresentation';
import './clientBookingRequests.css';

// Keep customer file names and comments readable without exposing storage URLs in history.
function ChangedValue({path,value,ar}){
 const empty=value==null||value===''||Array.isArray(value)&&!value.length;
 if(empty)return <span className="bsp-change-empty">{ar?'لا يوجد':'None'}</span>;
 if(['references.photos','references.files'].includes(path)&&Array.isArray(value)){
  const Icon=path==='references.photos'?ImageIcon:FileText;
  return <span className="bsp-change-files" role="list">{value.map((file,index)=>{
   let name=file&&typeof file==='object'?file.name:'';
   if(!name)name=`${path==='references.photos'?(ar?'صورة':'Photo'):(ar?'مستند':'Document')} ${index+1}`;
   return <span className="bsp-change-file" role="listitem" key={index}><Icon size={15} aria-hidden="true"/><span><strong>{name||(ar?'ملف مرفق':'Attachment')}</strong>{file?.comment&&<small>{file.comment}</small>}</span></span>;
  })}</span>;
 }
 return <span>{bookingFieldValue({},path,ar,value)||'—'}</span>;
}
// Each changed field has explicit before/after values under its own timeline step.
function ModifiedChanges({entry,ar}){
 const [open,setOpen]=useState(false),tr=(en,arabic)=>ar?arabic:en,changes=entry?.changes||[];
 if(!changes.length)return null;
 return <span className="bsp-changes"><button type="button" className="bsp-changes-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?tr('Hide changes','إخفاء التعديلات'):`${tr('View changes','عرض التعديلات')} (${changes.length})`}<ChevronDown size={14} aria-hidden="true"/></button>
  {open&&<span className="bsp-changes-list" role="list" aria-label={tr('Booking changes','تعديلات الحجز')}>{changes.map(change=><span key={change.path} className={`bsp-change${[change.from,change.to].every(value=>value==null||['string','number','boolean'].includes(typeof value)&&String(value).length<80)?' is-compact':''}`} role="listitem"><b>{fieldName(change.path,ar)||change.path}</b><span className="bsp-change-values">{[['from',tr('Before','قبل')],['to',tr('After','بعد')]].map(([side,label])=><span key={side} className={`bsp-change-${side}`}><small className="bsp-change-caption">{label}</small><ChangedValue path={change.path} value={change[side]} ar={ar}/></span>)}</span></span>)}</span>}</span>;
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
   (mods.length?mods:request.modifiedAt?[{at:request.modifiedAt,changes:[]}]:[]).forEach((entry,n)=>events.push({key:`modified-${n}`,label:label('modified'),entry,at:entry.at}));
   (request.availabilityHistory||[]).forEach((entry,n)=>{const status=entry.status==='unavailable'?'unavailable':'available';events.push({key:`${status}-h${n}`,label:label(status),at:entry.informedAt});});
   if(request.availability?.informedAt&&['available','unavailable'].includes(request.availability.status))events.push({key:request.availability.status,label:label(request.availability.status),at:request.availability.informedAt});
   // A confirmation made stale by a modification is not current any more, but its step stays.
   if(request.availabilityConfirmedAt&&!request.availability?.informedAt&&!(request.availabilityHistory||[]).some(entry=>new Date(entry.informedAt).getTime()===new Date(request.availabilityConfirmedAt).getTime()))events.push({key:'available',label:label('available'),at:request.availabilityConfirmedAt});
   const meetings=request.meetingCompletionHistory?.length?request.meetingCompletionHistory:request.meetingCompletedAt?[{completedAt:request.meetingCompletedAt}]:[];
   meetings.forEach((entry,index)=>events.push({key:`meeting_completed-${index}`,label:label('meeting_completed'),at:entry.completedAt}));
   // Publishing a quote and replying to an offer are separate milestones, even when they happen together.
   const first=history[0];
   const quotes=request.quoteHistory?.length?request.quoteHistory.map(item=>({at:item.at})):first?[{at:first.quotedAt||new Date(new Date(first.submittedAt).getTime()-1).toISOString(),noDate:!first.quotedAt},...(request.quotedAt&&new Date(request.quotedAt)>new Date(first.resolvedAt||first.submittedAt)?[{at:request.quotedAt}]:[])]:request.quotedAt?[{at:request.quotedAt}]:[];
   quotes.sort((a,b)=>new Date(a.at)-new Date(b.at)).forEach((quote,n)=>{
    const previous=quotes[n-1],resetBetween=previous&&(mods.length?mods:request.modifiedAt?[{at:request.modifiedAt}]:[]).some(change=>new Date(change.at)>new Date(previous.at)&&new Date(change.at)<=new Date(quote.at));
    const edited=Boolean(previous&&!resetBetween);
    events.push({key:`${edited?'quote_modified':'quote_ready'}-${n}`,label:edited?(ar?'تم تعديل عرض سعر الحجز':'Booking quote modified'):label('quote_ready'),at:quote.at,noDate:quote.noDate,
     info:n===0&&first?.quotedItems?.length?`${ar?'عرض السعر الأول':'Initial quote'}: ${bookingMoney(quoteTotals({items:first.quotedItems}).subtotal,ar)} ${ar?'قبل الضريبة':'before tax'}`:''});
   });
   history.forEach((offer,n)=>{events.push(offerStep(offer,n));if(replied(offer))events.push(replyStep(offer,n));});
   if(request.offerDeclinedAt)events.push({key:'declined-offer',label:audience==='client'?(ar?'رفضتَ العرض':'Offer declined'):(ar?'رفض العميل العرض':'Client declined the offer'),at:request.offerDeclinedAt});
   const acceptances=[...(request.quoteHistory||[]).map(quote=>quote.acceptedAt),request.acceptedAt].filter(Boolean);
   [...new Set(acceptances.map(at=>new Date(at).getTime()).filter(Number.isFinite).map(time=>new Date(time).toISOString()))].forEach((at,index)=>events.push({key:`quote_accepted-${index}`,label:label('quote_accepted'),at}));
   const sentReports=[...(request.quoteHistory||[]).map(quote=>quote.depositSentAt),request.depositSentAt].filter(Boolean);
   [...new Set(sentReports.map(at=>new Date(at).getTime()).filter(Number.isFinite))].forEach((time,index)=>events.push({key:`deposit_sent-${index}`,label:label('deposit_sent'),at:new Date(time).toISOString()}));
   if(request.changeRequestedAt&&!history.length)events.push({key:'offer-legacy',label:audience==='client'?(ar?'أرسلتَ عرضاً':'You sent an offer'):(ar?'أرسل العميل عرضاً':'Client sent an offer'),at:request.changeRequestedAt});
   (request.withdrawalHistory||[]).forEach((entry,n)=>{events.push({key:`withdrawn-h${n}`,label:label('cancelled_by_client'),at:entry.at});events.push({key:`revived-${n}`,label:audience==='client'?(ar?'أعاد الفريق فتح حجزك':'The team reopened your booking'):(ar?'أعدتَ فتح الحجز':'You reopened the booking'),at:entry.revivedAt});});
   if(j.branches?.cancelled&&request.cancelledAt)events.push({key:'withdrawn',label:label('cancelled_by_client'),at:request.cancelledAt});
   if(request.declinedBy==='admin'&&request.cancelledAt)events.push({key:'team_declined',label:audience==='client'?(ar?'رفض الفريق حجزك':'The team declined your booking'):(ar?'رفضتَ هذا الحجز':'You declined this booking'),at:request.cancelledAt});
   if(j.adminNext==='reactivate_or_close'&&request.expiresAt)events.push({key:'quote_expired',label:audience==='client'?(ar?'انتهت صلاحية عرضك':'Your quote expired'):(ar?'انتهت صلاحية عرض السعر':'Quote expired'),at:request.expiresAt});
   const paid=(request.payments||[]).filter(p=>!p.voided&&p.paidAt).map(p=>p.paidAt).sort();
   if(['deposit_paid','booked','paid_in_full'].includes(baseStage)&&paid.length)events.push({key:'deposit_paid',label:label('deposit_paid'),at:paid[0]});
   if(['booked','paid_in_full'].includes(baseStage))events.push({key:'booked',label:label('booked'),at:request.confirmedAt||paid[0]});
   if(baseStage==='paid_in_full')events.push({key:'paid_in_full',label:label('paid_in_full'),at:paid.at(-1)});
   (request.adminUndoHistory||[]).forEach((entry,index)=>{
    const historicStage=entry.stage==='cancelled'?'cancelled_by_client':entry.stage;
    const historicLabel=entry.stage==='expired'?(ar?'انتهت صلاحية عرض السعر':'Quote expired'):label(historicStage);
    if(entry.originalAt&&historicLabel&&!events.some(event=>event.at&&+new Date(event.at)===+new Date(entry.originalAt)))events.push({key:`${historicStage}-h${index}`,label:historicLabel,at:entry.originalAt,undone:true});
    const target=label(entry.toStage)||entry.toStage||'';
    events.push({key:`admin_undo-${index}`,label:audience==='client'?(ar?'تراجع المشرف عن خطوة':'Admin undid a step'):(ar?'تم التراجع عن خطوة':'Step undone by admin'),at:entry.at,info:target?`${ar?'المرحلة الحالية':'Returned to'}: ${target}`:''});
   });
   for(const event of events){
    if(event.entry?.undone)event.undone=true;
    if(!event.key.startsWith('modified-')&&!event.key.startsWith('admin_undo-')&&(request.adminUndoHistory||[]).some(entry=>entry.stepAt&&+new Date(event.at)>=+new Date(entry.stepAt)&&+new Date(event.at)<=+new Date(entry.at)))event.undone=true;
   }
   path=events.filter(event=>event.at).map((event,index)=>({event,index,time:new Date(event.at).getTime()})).filter(item=>Number.isFinite(item.time)).sort((x,y)=>x.time-y.time||x.index-y.index).map(item=>item.event);
  }
  return {path,history,baseStage,label};
}
export default function BookingStatusPipeline({request={},draft=false,ar=false,tr=text=>bookingText(text,ar),audience="admin",renderStepExtra,onAdminUndo,datePlacement='side'}){
  const [undoing,setUndoing]=useState(''),[undoError,setUndoError]=useState('');
  const undo=async step=>{setUndoing(step.key);setUndoError('');try{await onAdminUndo(step);}catch(error){setUndoError(error.message||'The step could not be undone.');}finally{setUndoing('');}};
  const fmt=value=>value?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'';
  const {path}=bookingPipelineSteps(request,{draft,ar,audience,tr});
  const base=key=>key.replace(/-h?\d+$/,'');
  const stage=draft?'draft':path.at(-1)?.key; // a withdrawal is its own final step (below), not a branch
  const now=path.findLastIndex(step=>step.key===stage);
  if(!path.length)return null;
  const group=key=>key.startsWith('offer-')?'offer':key.startsWith('reply-')||key.startsWith('quote-')?'reply':key==='declined-offer'?'declined':base(key);
  const modifiedNote=audience==='client'?(ar?'تم تعديل تفاصيل الحجز. سيراجع الفريق التوافر ويرشدك إلى الخطوات التالية.':'Booking details changed. The team will recheck availability and guide you through the next steps.'):(ar?'راجع التعديلات وأكد التوافر مجدداً قبل المتابعة.':'Review the changes and confirm availability again before continuing.');
  // Admin-side hints under the current step (the client app shows its own wording).
  const adminHints={
    modified:modifiedNote,
    offer:tr('The client sent an offer. Review it and publish a revised quote.'),
    reply:tr('You replied to the client’s offer. Publish a revised quote when you are ready.'),
    declined:tr('The client declined the offer. The booking stays open: revise the quote, or wait for the client.'),
    requested:tr('Booking received. Confirm the requested date and time are available, or explain why they are not.'),
    unavailable:[tr('Booking date unavailable. The client is invited to book an optional meeting to discuss date and time options.'),request.availability?.reason].filter(Boolean).join(' '),
    available:ar?'العميل مدعو لحجز اجتماع مع إيكو. بعد الاجتماع، أكد اكتماله قبل إرسال عرض السعر.':'The client is invited to meet with Echo. After the meeting, confirm it is completed before sending the quote.',
    meeting_completed:ar?'تم تأكيد اكتمال الاجتماع. أعد عرض السعر وأرسله للعميل.':'Meeting completion confirmed. Prepare and send the quote to the client.',
    quote_ready:tr('Booking quote sent. Waiting for the client to accept it or ask for changes.'),
    quote_modified:ar?'أرسلتَ عرض السعر المعدّل. بانتظار أن يراجعه العميل ويقبله أو يطلب تغييرات.':'You sent the modified quote. Waiting for the client to review it, accept it or ask for changes.',
    quote_accepted:tr('Quote accepted by the client. Record the deposit once you receive it.'),
    deposit_sent:ar?'أبلغ العميل بإرسال العربون. تحقق من استلامه ثم سجّل الدفعة.':'The client reported sending the deposit. Verify receipt, then record the payment.',
    deposit_paid:tr('Deposit received. The booking is confirmed once the required deposit is covered and the date and equipment checks pass.'),
    booked:tr('Booked. The client can now plan the event.'),
    paid_in_full:tr('Paid in full. The whole quote has been received.'),
    withdrawn:tr('The client withdrew this booking. It is closed: only an administrator can revive it.'),
    revived:tr('You revived this booking. It continues from the step it was withdrawn from.'),
    quote_expired:ar?'أعد تفعيل عرض السعر أو أغلق الحجز.':'Reactivate the quote or close the booking.',
    team_declined:ar?'أُغلق الحجز بواسطة الفريق.':'The booking was closed by the team.',
  }
  const clientHints={
    draft:ar?'لم يتم إرسال هذه المسودة بعد. أكمل بياناتك وأرسل طلب الحجز للانتقال إلى الخطوة التالية.':'This draft has not been submitted. Complete your details and send your booking request to move to the next stage.',
    modified:modifiedNote,
    offer:ar?'عرضك لدى الفريق. سيراجعه ويرسل عرض سعر محدّثاً.':'Your offer is with the team. They will review it and send a revised quote.',
    reply:ar?'ردّ الفريق على عرضك. راجع الرد أو أرسل عرضاً جديداً.':'The team replied to your offer. Review the reply, or send a new offer.',
    declined:ar?'رفضتَ العرض وحجزك ما زال مفتوحاً. يمكنك التفاوض على السعر أو قبول العرض لاحقاً.':'You declined the offer. Your booking stays open: you can still negotiate the price or accept the quote.',
    requested:[ar?'استلمنا طلب حجزك. يجري التحقق من التوافر.':'Your booking request was received. Availability is being checked.',tr('Khalil is reviewing your event plan. Pricing will appear here when the quote is ready.')].join(' '),
    available:ar?'تاريخ حجزك متاح. حدد اجتماعاً مع إيكو لمناقشة تفاصيل الحجز قبل عرض السعر.':'Your date is available. Schedule a meeting with Echo to discuss your booking before the quote.',
    meeting_completed:ar?'أكد الفريق اكتمال اجتماعك. يرجى انتظار عرض السعر.':'Echo has confirmed your meeting is completed. Please wait for your quote.',
    unavailable:request.availability?.reason||'',
    quote_ready:ar?'عرض السعر جاهز للمراجعة والقبول.':'Your quote is ready to review and accept.',
    quote_modified:ar?'عدّل الفريق عرض سعر حجزك. راجع الأسعار والشروط المحدّثة قبل القبول.':'The team modified your booking quote. Review the updated prices and terms before accepting.',
    quote_accepted:ar?'تم قبول العرض. اتبع تعليمات دفع العربون لتأكيد الحجز.':'Your quote is accepted. Follow the deposit instructions to confirm your booking.',
    deposit_sent:ar?'أبلغتَ الفريق بإرسال العربون. بانتظار تحقق المشرف من استلامه وتسجيله.':'You reported sending the deposit. Waiting for the admin to verify receipt and record it.',
    deposit_paid:ar?'تم تسجيل دفع عربونك. سيؤكد الفريق الحجز بعد التحقق من التاريخ والمعدات.':'Your deposit payment has been recorded. The team will confirm your booking after checking the date and equipment.',
    booked:ar?'تم تأكيد حجزك. يمكنك الآن التخطيط لفعاليتك.':'Your booking is confirmed. You can now plan your event.',
    paid_in_full:ar?'تم دفع المبلغ بالكامل. شكراً لك!':'Your booking is paid in full. Thank you!',
    withdrawn:ar?'سحبتَ هذا الحجز وهو مغلق. يستطيع المشرف فقط إعادة فتحه.':'You withdrew this booking. It is closed: only an administrator can revive it.',
    revived:ar?'أعاد المشرف فتح حجزك. يستمر من الخطوة التي سُحب منها.':'The administrator revived your booking. It continues from the step it was withdrawn from.',
    quote_expired:ar?'تواصل مع الفريق لمراجعة عرض سعر جديد.':'Contact the team to review a new quote.',
    team_declined:ar?'تواصل مع الفريق إذا كانت لديك أسئلة حول حجزك.':'Contact the team if you have questions about your booking.'
  };
  // Every step keeps its own sub text, current or not.
  const hintOf=step=>{const kind=group(step.key),table=audience==='admin'?adminHints:clientHints;return table[kind]||'';};
  // Once the booking has been modified, each step says which version it belongs to: Original, or Modified #1, #2 ... (the number of modifications made up to that step), so every edited version can be traced.
  const modifiedTimes=draft?[]:path.filter(step=>group(step.key)==='modified').map(step=>new Date(step.at).getTime()).sort((a,b)=>a-b);
  const versionOf=step=>{if(!modifiedTimes.length)return null;const time=new Date(step.at).getTime(),n=modifiedTimes.filter(item=>item<=time).length;return n?{kind:'modified',n}:{kind:'original'};};
  return <section className="booking-status-band" aria-label={tr('Booking status')}>
    <ol>{(draft||now<0?path:path.slice(0,now+1)).map((step,i)=>{const final=['paid_in_full','withdrawn','team_declined'].includes(step.key),done=i<now||(i===now&&(draft?i===path.length-1:final)),here=i===now&&!done,timestamp=i<=now&&!step.noDate?fmt(step.at):'';
      const isModified=group(step.key)==='modified';
      const undoStage=adminUndoStage(step.key,request);
      const canAdminUndo=audience==='admin'&&onAdminUndo&&!draft&&!step.undone&&(isModified?step.entry?.adminCanUndo:undoStage&&['available','meeting_completed','quote_ready','quote_accepted','deposit_sent','deposit_paid','booked','paid_in_full','negotiation','cancelled','expired'].includes(undoStage));
      const modifier=isModified&&['admin','client'].includes(step.entry?.actorRole)?step.entry.actorRole:null;
      return <li key={step.key} data-step={isModified?'modified':['offer','reply','declined'].includes(group(step.key))?'offer':group(step.key)} className={`${step.undone?'is-undone ':''}${done?'is-done':here?'is-here':i<now?'':'is-next'}${!draft&&now>=0&&i===now&&!final?' is-open-end':''}`} aria-current={here?'step':undefined}>
        <span className="node" aria-hidden="true">{done?<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>:here?<i/>:null}</span>
        <span className="label"><span className="bsp-title">{step.label}{modifier&&<em className={`bsp-modifier is-${modifier}`} aria-label={modifier==='admin'?(ar?'عدّله المشرف':'Modified by Admin'):(ar?'عدّله العميل':'Modified by Client')}>{modifier==='admin'?(ar?'المشرف':'Admin'):(ar?'العميل':'Client')}</em>}{versionOf(step)&&<em className={`bsp-version is-${versionOf(step).kind}`}>{versionOf(step).kind==='modified'?`${ar?'معدّل':'Modified'} #${versionOf(step).n}`:(ar?'أصلي':'Original')}</em>}{step.offer?.revision!=null&&<em className="bsp-revision">{ar?'المراجعة':'Revision'} #{step.offer.revision}</em>}</span>{datePlacement==='below-title'&&timestamp&&<small className="bsp-date">{timestamp}</small>}{isModified&&<small className="bsp-sub">{modifiedNote}</small>}{hintOf(step)&&!isModified&&<small className="bsp-hint">{hintOf(step)}</small>}{step.entry&&<ModifiedChanges entry={step.entry} ar={ar}/>}{step.info&&<small className="bsp-offer">{step.info}</small>}{step.reply&&<small className="bsp-offer">{step.offer.refused?(ar?'رُفض العرض':'The offer was refused'):''}{step.offer.refused&&step.offer.reply?.message?' · ':''}{step.offer.reply?.message||''}{step.offer.teamPrices&&!step.offer.refused?`${step.offer.reply?.message?' · ':''}${ar?'أسعار مقترحة لكل بند':'Reply prices for the items'}`:''}</small>}{step.offer&&!step.reply&&<small className="bsp-offer">{bookingMoney(quoteTotals({items:step.offer.items||[]}).subtotal,ar)}{step.offer.message?` · ${step.offer.message}`:''}{step.offer.refused?` · ${ar?'رُفض العرض':'Refused by the team'}`:''}</small>}{step.undone&&<small className="bsp-undone-label">{ar?'تم التراجع':'Undone'}</small>}{canAdminUndo&&<button type="button" className="bsp-admin-undo" disabled={Boolean(undoing)} aria-label={`${ar?'التراجع عن':'Undo'}: ${step.label}`} onClick={()=>void undo(step)}><RotateCcw size={13} aria-hidden="true"/>{undoing===step.key?(ar?'جارٍ التراجع…':'Undoing…'):(ar?'تراجع':'Undo step')}</button>}{renderStepExtra?.(step.key,i,now)}</span>{datePlacement==='side'&&<span className="bsp-side">{timestamp&&<small className="bsp-date">{timestamp}</small>}</span>}</li>;}).reverse()}</ol>{undoError&&<p className="bsp-undo-error" role="alert">{undoError}</p>}</section>;
}
