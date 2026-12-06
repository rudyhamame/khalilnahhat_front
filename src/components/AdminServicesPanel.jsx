import {revealBookingStatus} from '../lib/bookingStatusNavigation';
import {bookingNextAction} from '../lib/bookingNextAction';
import {adminUndoStage} from '../lib/adminBookingUndo';
import {quoteForCurrentCycle} from '../lib/bookingQuoteCycle';
import useBookingModifications from './useBookingModifications';
import BookingModificationActions from './BookingModificationActions';
import BookingNextAction from './BookingNextAction';
import BookingPageHeader from './BookingPageHeader';
import {exportBooking} from '../lib/exportBooking';
import CallChatPanel from '../echo/CallChatPanel';
import './adminBookingContact.css';
import StatusPipeline from './BookingStatusPipeline';
import BookingRequestList from './BookingRequestList';
import BookingCardSummary from './BookingCardSummary';
import {UnavailableReasonDialog} from './BookingAvailability';
import BookingQuoteEditor from './BookingQuoteEditor';
import './adminQuote.css';
import {adminStatusLabel} from '../lib/clientBookingJourney';
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import BookingDraftReview from './BookingDraftReview';
import BookingFiles from './BookingFiles';
import {bookingTreeViewerName} from '../lib/bookingAtoms.mjs';
import {OfferReviewButton} from './BookingNegotiation';
import {quoteTotals,withRentalPrice} from '../lib/quoteTotals.mjs';
import {buildQuoteDraft as buildDraft,patchQuoteDraft,quoteDraftTotals} from '../lib/bookingQuoteDraft';
import {useTree} from '../lib/tree';
import {quoteLineName} from '../lib/quoteAtoms';
import {mapsLink} from '../lib/mapsLink';
import VenueDistance from './VenueDistance';
import {fieldName as bookingFieldName,optionName,customerNameParts} from '../lib/eventOrderCore.mjs';
import {musicAtoms} from '../lib/musicAtoms.mjs';
import './adminBookingRequests.css';
import '../echo/eaAtomCode.css';
import AdminSelect from './AdminSelect';
import BookingDraftConversation from './BookingDraftConversation';
import { MapPin, MoreHorizontal, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useEffect, useMemo, useState } from 'react';
import {createMailApi} from '../echo/mail/mailApi';
import {useMailboxDraft} from '../echo/mail/useMailboxDraft';
import MailComposer from '../echo/mail/MailComposer';
import '../echo/adminEmail.css';



const clock12=value=>{const m=/^(\d{1,2}):(\d{2})/.exec(value||'');if(!m)return value||'';const h=Number(m[1]);return `${h%12||12}:${m[2]} ${h<12?'AM':'PM'}`;};
const readable=value=>String(value||'').replaceAll('_',' ').replace(/^./,char=>char.toUpperCase());
const eventDate=(value,ar=false)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return value||'Date not provided';return new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeZone:'America/Toronto'}).format(new Date(value+'T12:00:00-05:00'));};
const eventTime=value=>{const match=/^(\d{2}):(\d{2})$/.exec(value||'');if(!match)return value||'—';const hour=Number(match[1]);return `${hour%12||12}:${match[2]} ${hour>=12?'PM':'AM'}`;};


const hasDetail=value=>value!==null&&value!==undefined&&value!==''&&(!Array.isArray(value)||value.length>0);
const detailText=value=>typeof value==='boolean'?(value?'Yes':'No'):Array.isArray(value)?(value.every(item=>typeof item==='string')?value.map(readable).join(', '):value):value;
function bookingSections(request,ar=false) {
  const order=request.order||{},legacy=request.event||{},event=order.event||{},venue=event.venue||{},customer=order.customer||{},music=order.music||{},prefs=musicAtoms({order});
  const fieldName=key=>bookingFieldName(key,ar);
  const names=customerNameParts({...customer,fullName:customer.fullName??request.customerName});
  const start=event.startTime??legacy.startTime,end=event.endTime??legacy.endTime;
  const services=order.services??legacy.services??[];
  const files=items=>Array.isArray(items)&&items.length?items.filter(item=>{try{return new URL(item?.url).protocol==='https:';}catch{return false;}}).map((item,index)=><a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">{item.name||`File ${index+1}`}</a>):null;
  const references=(items,label)=>Array.isArray(items)&&items.length?items.filter(url=>{try{return new URL(url).protocol==='https:';}catch{return false;}}).map((url,index)=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{label} {index+1}</a>):null;
  const sections=[
    {title:'Event overview',required:true,rows:[[fieldName('event.type'),readable(event.type??legacy.eventType)],[fieldName('event.guestCount'),event.guestCount??legacy.guests],['Services',services.map(value=>optionName('services',value)).join(', ')],['Equipment rental',order.rental?.requested]]},
    {title:'Date & schedule',required:true,rows:[[fieldName('event.date'),hasDetail(event.date??legacy.eventDate)?eventDate(event.date??legacy.eventDate,ar):null],[fieldName('event.startTime'),start?eventTime(start):null],[fieldName('event.endTime'),end?`${eventTime(end)}${start&&end<start?' · next day':''}`:null],['Time zone',event.timezone||'America/Toronto']]},
    {title:'Venue & setup',required:true,rows:[[fieldName('event.venue.name'),venue.name??legacy.venueName],[fieldName('event.venue.address'),venue.address??legacy.venueAddress],[fieldName('event.venue.city'),venue.city??legacy.city],[fieldName('event.venue.postalCode'),venue.postalCode??legacy.postalCode],[fieldName('event.venue.country'),venue.country],[fieldName('event.venue.setting'),venue.setting?readable(venue.setting):typeof legacy.indoor==='boolean'?(legacy.indoor?'Indoor':'Outdoor'):null],[fieldName('event.venue.addressDetails'),venue.addressDetails],[fieldName('event.setup.requirements'),event.setup?.requirements??legacy.setupRequirements]]},
    {title:'Client & contact',required:true,rows:[[fieldName('customer.firstName'),names.firstName],[fieldName('customer.lastName'),names.lastName],[fieldName('customer.email'),customer.email??request.customerEmail],[fieldName('customer.phone'),customer.phone??legacy.phone],[fieldName('customer.contactMethod'),readable(customer.contactMethod??legacy.contactMethod)],[fieldName('customer.phoneContact'),customer.phoneContact?optionName('customer.phoneContact',customer.phoneContact):null],[fieldName('customer.company'),customer.company??legacy.company]]},
    {title:'DJ & MC services',rows:[[bookingTreeViewerName('music.djRequested',ar),music.djRequested],[bookingTreeViewerName('music.mcRequested',ar),music.mcRequested]]},
    {title:'Music preferences',rows:[[fieldName('music.languagePairs'),prefs.languages.map(item=>item.dialects.length?`${item.language} (${item.dialects.join(', ')})`:item.language).join('; ')||null],[fieldName('music.genres'),prefs.genres.join(', ')||null],[fieldName('music.suggestedSongs'),prefs.moments.map(row=>[row.moment,[row.title,row.artist].filter(Boolean).join(' — ')].filter(Boolean).join(': ')).join('; ')||null],[fieldName('music.favouriteSongs'),prefs.favourites.map(row=>[row.title,row.artist].filter(Boolean).join(' — ')).join('; ')||null],[fieldName('music.favouriteArtists'),prefs.artists.join(', ')||null]]},
    {title:"References & notes",wide:true,rows:[[fieldName('references.photos'),files(order.references?.photos)],[fieldName('references.images'),references(order.references?.images,'Photo link')],[fieldName('references.files'),files(order.references?.files)],[fieldName('additional.notes'),order.additional?.notes??legacy.notes],[fieldName('additional.voucherCode'),order.additional?.voucherCode],["Requested changes",request.changeRequest]]},
    {title:"Event planning",wide:true,rows:['brideName','groomName','timeline','partyEntrances','entranceSongs','firstDance','parentDances','dinnerMusic','cakeCutting','announcements','mustPlay','doNotPlay','specialRequests'].map(key=>[fieldName('planning.'+key),order.planning?.[key]])},
  ];
  return sections.map(section=>({...section,rows:section.rows.filter(([,value])=>hasDetail(value))})).filter(section=>section.required||section.rows.length);
}

function AdminServicesPanel({ requests:inputRequests, onPublishQuote:performPublishQuote, onQuoteAction:performQuoteAction, token, ar=false }) {
  const showBookingStatus=()=>{setBookingTab('details');setCol('status');revealBookingStatus('.admin-booking-layout');};
  async function onQuoteAction(...args){const result=await performQuoteAction(...args);if(result!==false)showBookingStatus();return result;}
  async function onPublishQuote(...args){const result=await performPublishQuote(...args);if(result!==false)showBookingStatus();return result;}
  const [voucherLoads,setVoucherLoads]=useState({});
  const requests=useMemo(()=>inputRequests.map(request=>{const loaded=voucherLoads[request.id],code=request.order?.additional?.voucherCode?.trim().toUpperCase();return !request.voucher&&loaded?.code===code&&loaded?.voucher?{...request,voucher:loaded.voucher}:request;}),[inputRequests,voucherLoads]);
  const {catalog:treeCatalog,equipment:treeEquipment}=useTree(); // the same live catalogue the Booking page numbers its equipment from
  const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
  // The same compose popup as the Email area: clicking a client's address opens it addressed to them (no native mail app).
  const mailApi=useMemo(()=>createMailApi(token),[token]);
  const composer=useMailboxDraft({owner:'admin-booking-requests',api:mailApi,onSent:()=>{}});
  const composeTo=address=>{if(!composer.draft){composer.compose();composer.edit('to',address);}else composer.compose();};
  const [selectedId,setSelectedId]=useState(()=>typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('booking'));
  const savedRequest=requests.find(request=>request.id===selectedId)||requests[0];
  const modifications=useBookingModifications(savedRequest,onQuoteAction,{admin:true,token,ar});
  const selectedRequest=savedRequest?{...quoteForCurrentCycle(savedRequest),order:modifications.order}:undefined;
  const voucherCode=selectedRequest?.order?.additional?.voucherCode?.trim().toUpperCase()||'';
  const voucherLoad=voucherLoads[selectedRequest?.id];
  const needsVoucher=Boolean(voucherCode&&!selectedRequest?.voucher&&!selectedRequest?.quotedAt&&selectedRequest?.journey?.repriceable&&modifications.count===0);
  const voucherPending=needsVoucher&&!(voucherLoad?.code===voucherCode&&voucherLoad.error);
  useEffect(()=>{
    if(!needsVoucher)return;
    let active=true;const id=selectedRequest.id;
    setVoucherLoads(current=>({...current,[id]:{code:voucherCode}}));
    apiRequest(`/admin/service-requests/${id}/voucher`,{method:'POST',token,body:{quoteRevision:selectedRequest.quoteRevision||0}}).then(result=>{if(active)setVoucherLoads(current=>({...current,[id]:{code:voucherCode,voucher:result.voucher}}));}).catch(error=>{if(active)setVoucherLoads(current=>({...current,[id]:{code:voucherCode,error:error.message||'The voucher could not be loaded.'}}));});
    return()=>{active=false;};
  },[needsVoucher,selectedRequest?.id,selectedRequest?.quoteRevision,voucherCode,token]);
  const [bookingTab,setBookingTab]=useState('details');
  // Portrait / tablet: each column of the Booking tab is a full-size tab, the tab bar is the first row of the page (same as the client dashboard).
  const MQ='(orientation: portrait), (pointer: coarse) and (max-width: 1366px)';
  const [portrait,setPortrait]=useState(()=>typeof window!=='undefined'&&window.matchMedia(MQ).matches),[col,setCol]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).has('booking')?'status':'list');
  useEffect(()=>{const query=window.matchMedia(MQ),update=()=>setPortrait(query.matches);update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
  const hasQuote=Boolean(selectedRequest&&(['meeting_completed','quote_ready','quote_accepted','deposit_sent','deposit_paid','booked','paid_in_full'].includes(selectedRequest.bookingStatus||selectedRequest.journey?.clientStatus)||selectedRequest.quotedAt));
  const activeTab=bookingTab==='files'&&selectedRequest?'files':bookingTab==='quote'&&hasQuote?'quote':'details';
  const [drafts, setDrafts] = useState({});
  const [publishingId, setPublishingId] = useState('');
  const [availabilityBusy,setAvailabilityBusy]=useState(''),[unavailableRequest,setUnavailableRequest]=useState(null);
  const isAvailable=request=>request.availability?.status==='available'||(!request.availability&&Boolean(request.availabilityAcceptedAt));
  const informAvailability=async(request,decision,reason)=>{
    setAvailabilityBusy(request.id);setStatuses(current=>({...current,[request.id]:''}));
    try{const result=await onQuoteAction(request.id,'admin-review',{decision,quoteRevision:request.quoteRevision||0,...(reason?{reason}:{})});setStatuses(current=>({...current,[request.id]:result.notificationSent?'':tr('Availability saved on the customer dashboard, but the email could not be sent.')}));return result;}catch(error){setStatuses(current=>({...current,[request.id]:error.message}));throw error;}finally{setAvailabilityBusy('');}
  };
  const [statuses, setStatuses] = useState({});
  const [rateFeedback,setRateFeedback]=useState({});
  // The saved default quote terms (independent of any booking). null until loaded, so drafts are not built without them.
  const [termsDefaults,setTermsDefaults]=useState(null);
  useEffect(()=>{let live=true;apiRequest('/admin/quote-terms',{token}).then(result=>{if(live)setTermsDefaults(result.terms||{});}).catch(()=>{if(live)setTermsDefaults({});});return()=>{live=false;};},[token]);
  const saveTerms=async request=>{
    const draft=drafts[request.id]||buildDraft(request,undefined,termsDefaults),options=draft.paymentOptions||[];
    setStatuses(current=>({...current,[request.id]:''}));
    try{const result=await apiRequest('/admin/quote-terms',{method:'PUT',token,body:{validDays:Number(draft.validDays)||7,paymentInstructions:draft.paymentInstructions||'',paymentOptions:options,etransferEmail:options.includes('etransfer')?(draft.etransferEmail||'').trim():''}});setTermsDefaults(result.terms);setStatuses(current=>({...current,[request.id]:tr('Saved as your default quote terms.')}));}
    catch(error){setStatuses(current=>({...current,[request.id]:error.message||tr('The terms could not be saved.')}));}
  };
  // Fill rates from the pricing engine (policies, event hours, packages). The admin still reviews every rate before publishing.
  const fillFromEngine = async (request, draft) => {
    setRateFeedback(current=>({...current,[request.id]:''}));
    try {
      const { suggestions, warnings } = await apiRequest(`/admin/pricing/suggest/${request.id}`, { method: 'POST', token, body: { items: draft.items.map((i) => ({ serviceId: i.serviceId, quantity: i.quantity })) } });
      const filled = suggestions.filter((x) => x.unitPrice != null);
      setDrafts((current) => ({ ...current, [request.id]: { ...buildDraft(request, current[request.id], termsDefaults), prices: { ...draft.prices, ...Object.fromEntries(filled.map((x) => [x.serviceId, x.unitPrice.toFixed(2)])) } } }));
      const skipped = suggestions.length - filled.length;
      setRateFeedback((current) => ({ ...current, [request.id]: `Filled ${filled.length} rate(s) from the pricing engine.${skipped ? ` ${skipped} need a manual price.` : ''}${warnings.length ? ' ' + warnings[0] : ''}` }));
    } catch (error) { setRateFeedback((current) => ({ ...current, [request.id]: error.message || 'The pricing engine could not suggest rates.' })); }
  };

  useEffect(() => {
    if (termsDefaults === null) return;
    setDrafts((current) =>
      Object.fromEntries(requests.map((request) => [request.id, buildDraft(request, current[request.id], termsDefaults)])),
    );
  }, [requests, termsDefaults]);

  const requestCountLabel = useMemo(
    () => ar?`${requests.length} طلب`:`${requests.length} REQUEST${requests.length === 1 ? '' : 'S'}`,
    [requests.length,ar],
  );

  const patchDraft=(id,patch)=>setDrafts(current=>{
    const request=requests.find(item=>item.id===id);if(!request)return current;
    return {...current,[id]:patchQuoteDraft(request,current[id],patch,termsDefaults)};
  });
  const updatePrice=(id,serviceId,value)=>patchDraft(id,base=>({prices:{...base.prices,[serviceId]:value}}));
  const updateNote=(id,value)=>patchDraft(id,{adminNote:value});

  const runAction = async (request, action, body) => {
    setStatuses((current) => ({ ...current, [request.id]: '' }));
    try {
      const result=await onQuoteAction(request.id, action, body);
      setStatuses((current) => ({ ...current, [request.id]: action==='meeting-completed'?(result?.notificationSent===false?'Meeting confirmed on the client dashboard, but the email could not be sent.':'Meeting confirmed as completed. The client is waiting for the quote.'):`Done: ${action}.` }));
    } catch (error) {
      setStatuses((current) => ({ ...current, [request.id]: error.message || tr("Action failed.") }));
      window.alert(error.message || tr("Action failed.")); // the message used to be easy to miss (for example: a booking with recorded payments cannot be deleted)
    }
  };

  const setField=(id,field,value)=>patchDraft(id,{[field]:value});

  const publishQuote = async (request) => {
    if(modifications.count){setStatuses(current=>({...current,[request.id]:ar?'حدّث الحجز أولاً لحفظ التعديلات المعلّقة.':'Update the booking first to save your pending changes.'}));return;}
    if(!isAvailable(request)){setStatuses(current=>({...current,[request.id]:tr('Inform availability before publishing the quote.')}));return;}
    const draft = drafts[request.id] || buildDraft(request, undefined, termsDefaults);
    if(!request.quotedAt&&!request.journey?.canPublishQuote){setStatuses(current=>({...current,[request.id]:ar?'أكد اكتمال الاجتماع قبل إرسال عرض السعر.':'Confirm the meeting is completed before sending the quote.'}));return;}
    const controls=[...document.querySelectorAll('#admin-booking-quote-panel input[required],#admin-booking-quote-panel textarea[required]')];
    const invalid=controls.find(control=>!control.disabled&&!control.checkValidity());
    if(invalid){invalid.reportValidity();invalid.focus();return;}
    if(!draft.paymentInstructions?.trim()||!(draft.paymentOptions||[]).length){setStatuses(current=>({...current,[request.id]:ar?'أكمل تعليمات الدفع واختر طريقة دفع واحدة على الأقل.':'Enter payment instructions and select at least one payment option.'}));return;}

    if(!Number.isInteger(Number(draft.validDays))||Number(draft.validDays)<1||Number(draft.validDays)>60||!Number.isFinite(Number(draft.taxPercent))||Number(draft.taxPercent)<0||Number(draft.taxPercent)>30||!Number.isFinite(Number(draft.depositAmount))||Number(draft.depositAmount)<0||(draft.depositType==='percent'&&!(Number(draft.depositPercent)>=0&&Number(draft.depositPercent)<=100))){
      setStatuses(current=>({...current,[request.id]:'Check quote terms: validity 1–60 days, tax 0–30%, and a non-negative deposit.'}));return;
    }
    if((draft.paymentOptions||[]).includes('etransfer')&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((draft.etransferEmail||'').trim())){setStatuses(current=>({...current,[request.id]:tr('Enter the email address that receives the e-transfer.')}));return;}
    const rentalPrices = withRentalPrice(draft.items, draft.prices); // Equipment Rental = the sum of the equipment prices
    const hasMissingPrice = draft.items.filter((item) => item.serviceId !== 'svc-rental').some((item) => {
      const value = draft.prices?.[item.serviceId];
      return value === '' || !Number.isFinite(Number(value)) || Number(value) < 0;
    });

    if (hasMissingPrice) {
      setStatuses((current) => ({
        ...current,
        [request.id]: 'Enter a valid amount for every service before publishing.',
      }));
      return;
    }

    const subtotal=quoteTotals({items:draft.items.map(item=>({...item,unitPrice:Number(rentalPrices[item.serviceId])}))}).subtotal;
    if(!Number.isFinite(Number(draft.discountValue))||Number(draft.discountValue)<0||(draft.discountType==='percent'?Number(draft.discountValue)>100:Number(draft.discountValue)>subtotal)){
      setStatuses(current=>({...current,[request.id]:'Discount must be between zero and the subtotal, or between 0% and 100%.'}));return;
    }
    setPublishingId(request.id);
    setStatuses((current) => ({ ...current, [request.id]: '' }));

    try {
      const result = await onPublishQuote(request.id, {
        quoteRevision:draft.quoteRevision,
        negotiationRevision:request.negotiationRevision||0,
        ...(draft.proposalRevision?{proposalRevision:draft.proposalRevision}:{}),
        items: draft.items.map((item) => ({
          serviceId: item.serviceId,
          unitPrice: Number(rentalPrices[item.serviceId]),
        })),
        adminNote: draft.adminNote || '',
        validDays: Number(draft.validDays) || 7,
        taxPercent: Number(draft.taxPercent) || 0,
        discountType: draft.discountType,
        discountValue: Number(draft.discountValue)||0,
        depositAmount: quoteTotals({...draft,items:draft.items.map(item=>({...item,unitPrice:Number(rentalPrices[item.serviceId])}))}).deposit,
        paymentInstructions: draft.paymentInstructions || '',
        paymentOptions: draft.paymentOptions || [],
        etransferEmail: (draft.paymentOptions||[]).includes('etransfer')?(draft.etransferEmail||'').trim():'',
      });
      setStatuses((current) => ({
        ...current,
        [request.id]: result.notificationSent ? '' : 'Quote published, but the customer email could not be sent. Check the Brevo configuration.',
      }));
    } catch (error) {
      setStatuses((current) => ({
        ...current,
        [request.id]: error.message || 'The quote could not be published.',
      }));
    } finally {
      setPublishingId('');
    }
  };

  const undoPipelineStep=async step=>{
    const request=selectedRequest;if(!request)return;
    const modification=step.key.startsWith('modified-'),stage=adminUndoStage(step.key,request);
    const hasPayments=(request.payments||[]).some(payment=>!payment.voided);
    const voidsPayments=hasPayments&&(modification||!['booked','negotiation','expired','cancelled'].includes(stage));
    const message=ar?'التراجع عن هذه الخطوة وإعادة الحجز للمرحلة السابقة؟ سيبقى السجل محفوظاً.':'Undo this step and return the booking to the preceding stage? The history will be retained.';
    const paymentNote=voidsPayments?(ar?' سيتم إبطال قيود الدفع المتأثرة مع إبقائها في السجل. هذا لا يعيد الأموال.':' Affected payment entries will be voided and kept in history. This does not issue a refund.'):'';
    if(!window.confirm(message+paymentNote))return;
    await onQuoteAction(request.id,modification?'admin-undo-modification':'admin-undo-step',{quoteRevision:request.quoteRevision||0,acknowledgePayments:voidsPayments,...(modification?{index:Number(step.key.split('-').at(-1))}:{stage,stepKey:step.key,stepAt:step.at})});
  };

  const nextPlan=bookingNextAction(selectedRequest,{admin:true,pending:modifications.count,tab:activeTab,ar});
  const revealNext=(tab,selector)=>{setBookingTab(tab);requestAnimationFrame(()=>{const target=document.querySelector(selector);{let box=target?.parentElement;while(box&&box.scrollHeight<=box.clientHeight+1)box=box.parentElement;if(box&&box!==document.body&&box!==document.documentElement){const a=target.getBoundingClientRect(),b=box.getBoundingClientRect();box.scrollBy({top:a.top-b.top-(b.height-a.height)/2,behavior:'smooth'});}}(target?.matches('textarea,input')?target:target?.querySelector('input,textarea,select'))?.focus({preventScroll:true});});};
  const performNext=async action=>{
    const request=selectedRequest;if(!request)return;
    if(action==='confirmDate')return informAvailability(request,'accept');
    if(action==='completeMeeting'){if(!window.confirm(ar?'تأكيد اكتمال الاجتماع مع العميل؟ سيُطلب من العميل انتظار عرض السعر.':'Confirm that the meeting with the client is completed? The client will be asked to wait for the quote.'))return;return runAction(request,'meeting-completed',{quoteRevision:request.quoteRevision||0});}
    if(action==='unavailable'){setUnavailableRequest(request);return;}
    if(action==='quote'){setBookingTab('quote');if(portrait)setCol('details');return;}
    if(action==='deposit'){window.history.pushState({},'',`/admin/transactions?booking=${encodeURIComponent(request.id)}`);window.dispatchEvent(new PopStateEvent('popstate'));return;}
    if(action==='reactivate')return runAction(request,'extend',{days:Number(drafts[request.id]?.validDays)||7});
    if(action==='contact')revealNext(activeTab,'.meeting-room-chat textarea,.meeting-room-chat input');
  };

  const body=(
    <>
      <BookingPageHeader ar={ar} idPrefix="admin-booking" value={activeTab} onChange={setBookingTab} onExport={selectedRequest?()=>exportBooking(selectedRequest,{token,admin:true,ar}):undefined} hasBooking={Boolean(selectedRequest)} hasQuote={hasQuote}>{selectedRequest?.journey?.branches?.cancelled?.canRestore&&<button type="button" className="booking-page-revive" onClick={async()=>{if(!window.confirm(tr('Revive this booking? It returns to the step it was withdrawn from.')))return;try{await onQuoteAction(selectedRequest.id,'revive',{});}catch(error){window.alert(error.message||tr('Action failed.'));}}}>{tr('Revive booking')}</button>}
        <BookingModificationActions modifications={modifications} ar={ar}/>
        {selectedRequest&&(()=>{
            // Pipeline actions navigate to quote preparation; only the Quote heading publishes it.
            const r=selectedRequest,stage=r.journey?.clientStatus;
            // One primary action for the stage, secondary corrections beside it, and the destructive ones tucked in "More".
            return <div className="booking-publish-action" data-stage={stage}>

              <button type="button" className="booking-page-cancel is-danger" onClick={async()=>{if(!window.confirm(tr("Delete this booking permanently? It is removed from the database and from the client's dashboard, and cannot be undone.")))return;try{await onQuoteAction(r.id,'delete',{confirmation:'DELETE'});}catch(error){if(error.payload?.code==='HAS_PAYMENTS'&&window.confirm(tr('This booking has recorded payments. Delete it together with its payments? This cannot be undone.'))){await runAction(r,'delete',{confirmation:'DELETE',includePayments:true});}else{window.alert(error.message||tr('Action failed.'));return;}}setSelectedId(null);}}><Trash2 size={14} aria-hidden="true"/>{tr("Delete booking")}</button>
            </div>;
          })()}
      </BookingPageHeader>
      <div className="admin-booking-layout">
        <BookingRequestList requests={requests} selectedId={selectedRequest?.id} onSelect={id=>{setSelectedId(id);setBookingTab('details');if(portrait)setCol('status');}} ar={ar} countLabel={requestCountLabel}/>
      <section id="admin-booking-detail" className="admin-booking-detail-column" aria-labelledby="admin-booking-detail-title">
        {requests.length ? (
          [selectedRequest].map((request) => {
            const draft = drafts[request.id] || buildDraft(request, undefined, termsDefaults);
            // The Quote column appears only once the date is confirmed (Booking date available or later), or when a quote already exists.
            const showQuote=hasQuote;
            const feedback=statuses[request.id]===tr('Availability saved and emailed to the customer.')?'':statuses[request.id];
            const totals=quoteDraftTotals(draft);

            return (
              <div key={request.id} className="admin-booking-detail-body" data-view={activeTab} data-quote={showQuote?'on':'off'}>
                <aside className="booking-brief-heading booking-summary admin-booking-summary-aside" aria-label={tr("Booking summary")}>
                  <div className="booking-summary-main">
                  <div className="booking-summary-who">
                    <h3>{request.customerName}</h3>
                    <a href="#compose" onClick={event=>{event.preventDefault();composeTo(request.customerEmail);}}>{request.customerEmail}</a>
                    {(request.order?.customer?.phone||request.event?.phone)&&<a href={`tel:${request.order?.customer?.phone||request.event?.phone}`}>{request.order?.customer?.phone||request.event?.phone}</a>}
                  </div>
                  <div className="booking-summary-foot">
                    <div><span>{tr("Booking code")}</span><code>{request.requestNumber||request.id}</code></div>
                  </div>
</div>
                  <StatusPipeline request={request} ar={ar} tr={tr} datePlacement="below-title" onAdminUndo={undoPipelineStep} renderStepExtra={(key,index,current)=>index===current&&nextPlan?.actions.length?<BookingNextAction ar={ar} busy={Boolean(availabilityBusy)||Boolean(publishingId)} plan={{...nextPlan,actions:nextPlan.actions.map(action=>action.id==='confirmDate'&&request.modifiedAt?{...action,label:ar?'تأكيد توافر الحجز مجدداً':'Make booking available again'}:action)}} onAction={performNext}/>:null}/>
                </aside>
              <article className="admin-service-request-card" role="tabpanel" id="admin-booking-details-panel" aria-labelledby="admin-booking-details-tab" tabIndex={0} hidden={activeTab!=='details'} aria-busy={publishingId===request.id}>

              
                <div id="booking-tab-panel">
                <div className="booking-detail-sections">
                  {request.order&&<BookingDraftReview stepped order={{...request.order,customer:{...request.order.customer,...(n=>({firstName:request.order.customer?.firstName||n.firstName,lastName:request.order.customer?.lastName||n.lastName}))(customerNameParts({...request.order.customer,fullName:request.order.customer?.fullName??request.customerName}))}}} snapshot ar={ar} edit={modifications.edit}/>}
                  {bookingSections(request,ar).map(section=>request.order&&section.title==="References & notes"?{...section,rows:section.rows.filter(([label])=>label==="Requested changes")}:section).filter(section=>!request.order||section.title==="Event planning").map((section,index)=><section key={section.title} id={section.title==="Event planning"?"admin-booking-planning":undefined} className={`booking-detail-section${section.wide?' is-wide':''}`} aria-label={tr(section.title)}>
                    <h4><span aria-hidden="true">{String(index+1).padStart(2,'0')}</span>{tr(section.title)}</h4>
                    <dl>{section.rows.map(([label,value])=><div key={label}><dt>{tr(label)}</dt><dd>{detailText(value)}</dd></div>)}</dl>
                    {!section.rows.length&&<p className="booking-detail-empty">{tr("No details provided.")}</p>}
                  </section>)}
                </div>
                </div>
                {feedback ? (
                  <p className="admin-service-request-feedback" role="status">
                    {feedback}
                  </p>
                ) : null}
              </article>
              <section className="booking-files-panel" role="tabpanel" id="admin-booking-files-panel" aria-labelledby="admin-booking-files-tab" tabIndex={0} hidden={activeTab!=='files'}>{activeTab==='files'&&<BookingFiles admin requestId={request.id} token={token} ar={ar} order={request.order} edit={modifications.edit}/>}</section>
              {showQuote&&<aside className="booking-conversation-aside booking-quote-aside" aria-label={tr("Quote")} role="tabpanel" id="admin-booking-quote-panel" aria-labelledby="admin-booking-quote-tab" tabIndex={0} hidden={activeTab!=='quote'}><header className="booking-column-heading booking-quote-heading"><h3>{tr("Quote")}</h3>{request.journey.repriceable&&<button type="button" className="booking-quote-publish primary-button" disabled={!request.journey.canPublishQuote||Boolean(publishingId)||termsDefaults===null||modifications.count>0||voucherPending} onClick={()=>publishQuote(request)}>{publishingId===request.id?(request.quotedAt?(ar?'جارٍ التحديث…':'Updating…'):(ar?'جارٍ الإرسال…':'Sending…')):request.quotedAt?(ar?'تحديث عرض السعر':'Update quote'):tr("Send quote")}</button>}</header>
                <div className="booking-quote-panel">
                {feedback&&<p className="admin-service-request-feedback" role="status">{feedback}</p>}
                <OfferReviewButton ar={ar} request={request} onRefuse={message=>onQuoteAction(request.id,'negotiation/refuse',{message})} onEditOffer={items=>onQuoteAction(request.id,'negotiation/edit',{items})} onModify={items=>onQuoteAction(request.id,'negotiation/modify',{items})} onAdopt={request.journey.repriceable ? offer=>onQuoteAction(request.id,'negotiation/accept',{}) : undefined}/>
                {draft.proposalRevision&&<p role="status">Editing client offer {draft.proposalRevision}. Publishing sends a new quote for the client to accept or decline.</p>}
                <BookingQuoteEditor overview voucherStatus={needsVoucher?{error:!voucherPending,message:voucherPending?(ar?'جارٍ تحميل القسيمة…':'Loading voucher…'):voucherLoad.error}:null} termsExtra={request.journey.extendable && request.quotedAt ? <div className="bqe-extend"><button type="button" className="secondary-button" onClick={() => runAction(request, 'extend', { days: Number(draft.validDays) || 7 })}>{request.journey.adminNext === 'reactivate_or_close' ? tr("Reactivate") : tr("Extend")} {Number(draft.validDays) || 7} {ar?'أيام':'days'}</button></div> : null} termsDefaults={termsDefaults} onApplyTerms={()=>{for(const key of ['validDays','paymentInstructions','paymentOptions','etransferEmail'])setField(request.id,key,termsDefaults[key]??(key==='paymentOptions'?[]:''));}} onSaveTerms={()=>saveTerms(request)} request={request} draft={draft} totals={totals} catalog={treeCatalog} equipment={treeEquipment} ar={ar} editable={request.journey.repriceable&&!publishingId} rateFeedback={rateFeedback[request.id]}
                  onPriceChange={(id,value)=>updatePrice(request.id,id,value)} onFieldChange={(key,value)=>setField(request.id,key,value)} onNoteChange={value=>updateNote(request.id,value)} onFillRates={()=>fillFromEngine(request,draft)}/>
                </div>
              </aside>}
              <aside className="admin-booking-contact-aside" aria-label={ar?'الدردشة والمكالمات مع العميل':'Chat and calls with client'}><CallChatPanel key={request.id} bookingId={request.id} token={token} ar={ar}/></aside>
              </div>
            );
          })
        ) : (
          <div className="admin-services-empty">
            <strong>{tr("No service requests yet")}</strong>
            <p>Signed-in customer requests from the Services page will appear here.</p>
          </div>
        )}
      </section>
      </div>
      <div className="admin-email" style={{display:'contents'}}><MailComposer composer={composer} onReview={()=>{}} polish={body=>apiRequest('/admin/ai/email-polish',{method:'POST',token,body})}/></div>
      {unavailableRequest&&<UnavailableReasonDialog request={unavailableRequest} token={token} ar={ar} onClose={()=>setUnavailableRequest(null)} onConfirm={reason=>informAvailability(unavailableRequest,'unavailable',reason)}/>}
    </>
  );
  if(!portrait)return body;
  const COLS=[['list',tr('Bookings')],['status',tr('Booking status')],['details',tr('Booking details')],['chat',tr('Contact')]];
  return <div className="admin-booking-tabbed" data-col={col}><nav className="aw-col-tabs is-inline" role="tablist" aria-label={tr('Booking columns')}>{COLS.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={col===id} disabled={id!=='list'&&!selectedRequest} onClick={()=>setCol(id)}>{label}</button>)}</nav>{body}</div>;
}

export default AdminServicesPanel;
