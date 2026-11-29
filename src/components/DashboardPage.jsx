import BookingHistory from './BookingHistory';
import ClientBookingHeaderActions from './ClientBookingHeaderActions';
import useBookingModifications from './useBookingModifications';
import BookingModificationActions from './BookingModificationActions';
import MeetingPage from '../echo/MeetingPage';
import CallChatPanel from '../echo/CallChatPanel';
import BookingContactPage from './BookingContactPage';
import BookingPageHeader from './BookingPageHeader';
import BookingCardSummary from './BookingCardSummary';
import {customerNameParts} from '../lib/eventOrderCore.mjs';
import BookingRequestList from './BookingRequestList';
import BookingStatusPipeline from './BookingStatusPipeline';
import BookingQuoteEditor from './BookingQuoteEditor';
import './adminBookingContact.css';
import './adminBookingRequests.css';
import './clientBookingRequests.css';
import {ClientAvailabilityNotice} from './BookingAvailability';
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import BookingNegotiation from './BookingNegotiation';
import {clientBookingJourney} from '../lib/clientBookingJourney';
import { EllipsisVertical, FileDown, PackageCheck, Check } from 'lucide-react';
import {quoteTotals} from '../lib/quoteTotals.mjs';
import { openBookingConfirmation } from '../lib/bookingConfirmation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PaymentsBlock, PlanningForm } from '../echo/ClientExtras';
import ClientProfile from './ClientProfile';
import ClientWorkspace from './ClientWorkspace';
import BookingConversationHistory from './BookingConversationHistory';
import BookingDraftReview from './BookingDraftReview';
import BookingFiles from './BookingFiles';
import BookingReceiptNotice from '../echo/BookingReceiptNotice';
import '../echo/bookingConfirmation.css';





function QuoteActions({ request, onQuoteAction, ar=false, pill=false }) {
  const tr=text=>bookingText(text,ar);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!request.journey.awaitingClient) {
    // The pill stays split after the client has decided: the right half says what they did (no button, there is nothing left to accept).
    if (!pill || request.journey.isBooked) return null;
    const done = request.journey.branches?.decisions?.filter((item) => item.reached) || [];
    if (done.some((item) => item.canUndo && item.status === 'quote_accepted') || done.some((item) => item.status === 'quote_accepted')) return <span className="booking-heading-accept is-done">✓ {tr("QUOTE ACCEPTED")}</span>;
    if (done.length) return <span className="booking-heading-accept is-wait">{tr("OFFER SENT")}</span>;
    return null;
  }
  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      await onQuoteAction(request.id, 'accept', {quoteRevision:request.quoteRevision||0});
    } catch (e) {
      setError(e.message || tr("Action failed."));
    } finally {
      setBusy(false);
    }
  };
  const decline = async () => {
    if (!window.confirm(tr('Decline this offer? Your booking stays open: you can still negotiate the price or accept the quote later.'))) return;
    setBusy(true);
    setError('');
    try {
      await onQuoteAction(request.id, 'decline-offer', {});
    } catch (e) {
      setError(e.message || tr("Action failed."));
    } finally {
      setBusy(false);
    }
  };
  if (pill) return <>{!request.offerDeclinedAt?<button type="button" className="booking-heading-decline" disabled={busy} onClick={decline}>{tr("DECLINE OFFER")}</button>:null}<button type="button" className="booking-heading-accept" disabled={busy} onClick={accept} title={error||undefined}><Check size={16} aria-hidden="true"/>{tr("ACCEPT QUOTE")}</button></>;
  return (
    <div className="dashboard-quote-actions">
      <button type="button" className="primary-button" disabled={busy} onClick={accept}>{tr("ACCEPT QUOTE")}</button>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}

function DepositInstructions({ request, ar=false }) {
  const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
  return (
    <div className="dashboard-quote-actions">
      <p>{ar?`تم قبول العرض. لتأكيد الحجز وحجز الموعد، ادفع العربون البالغ ${money(request.deposit)} بتحويل إلكتروني أو شيك أو تحويل مصرفي (لا يُقبل النقد).`:`Accepted. To confirm your booking and reserve your date, pay the deposit of ${money(request.deposit)} by e-transfer, cheque or bank transfer (cash is not accepted).`}</p>
      {request.paymentOptions?.length ? <p>{`${tr('Payment options')}: ${request.paymentOptions.map(method=>tr(({etransfer:'E-transfer',cheque:'Cheque',bank_transfer:'Bank transfer',other:'Other'})[method]||method)).join(', ')}`}</p> : null}
      {request.paymentOptions?.includes('etransfer') && request.etransferEmail ? <p>{`${tr('Send the e-transfer to')}: ${request.etransferEmail}`}</p> : null}
      {request.paymentInstructions ? <p>{`${tr('How to pay')}: ${request.paymentInstructions}`}</p> : <p>{tr("We will send you the payment details shortly.")}</p>}
      <p>{tr("Your date is confirmed once we record your deposit.")}</p>
    </div>
  );
}

// Where a request is on its way. The labels, order and current step all come from the server's journey (booking-journey.js).
// When each status was reached, from the booking's own timestamps.
function StatusSteps({ journey, request, ar=false, onUndo, onClientStep }) {
  if (journey.step === null && !journey.branches?.cancelled) return <p className={`dashboard-status-end is-${journey.status}`}>{journey.label}</p>;
  return <BookingStatusPipeline request={request} ar={ar} audience="client" datePlacement="below-title" onUndo={onUndo} onClientStep={onClientStep}/>;
}

function RequestedServices({requests,onQuoteAction,authToken,ar=false}){
 const tr=text=>bookingText(text,ar);
 const [selectedId,setSelectedId]=useState(()=>typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('booking')||'');
 const savedRequest=requests.find(request=>request.id===selectedId)||requests[0];
 const modifications=useBookingModifications(savedRequest,onQuoteAction,{token:authToken,ar});
 const request=savedRequest?{...savedRequest,order:modifications.order}:undefined;
 const [portrait,setPortrait]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(orientation: portrait)').matches);
 useEffect(()=>{const query=window.matchMedia('(orientation: portrait)'),update=()=>setPortrait(query.matches);update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
 const [bookingTab,setBookingTab]=useState('details');
 // Portrait: each column of the Booking tab is a full-size tab, and the tabs sit in the dashboard header.
 const [col,setCol]=useState('status'),[topbar,setTopbar]=useState(null);
 useEffect(()=>{setTopbar(document.querySelector('.aw-topbar'));},[]);
 const COLS=[['status',tr('Booking status')],['details',tr('Booking details')],['chat',tr('Meet Echo')]];
 const activeTab=bookingTab==='files'&&request?'files':bookingTab==='quote'&&request?.journey.showsPrices?'quote':'details';
 const draft=request?{items:request.items||[],prices:Object.fromEntries((request.items||[]).map(item=>[item.serviceId,item.unitPrice??0])),discountType:request.discountType||'amount',discountValue:request.discountValue||0,taxPercent:request.taxPercent??0,depositAmount:request.deposit||0,depositType:'amount',validDays:request.validDays||7,adminNote:request.adminNote||'',paymentInstructions:request.paymentInstructions||'',paymentOptions:request.paymentOptions||[],etransferEmail:request.etransferEmail||''}:null;
 // Equipment is counted once (through the Equipment Rental line); computed here from the quote lines so the numbers stay right whichever server version answered.
 const totals=request?quoteTotals({items:request.items||[],discountType:request.discountType,discountValue:request.discountValue,taxPercent:request.taxPercent,depositAmount:request.deposit}):null;
 return <><section className="client-booking-requests" data-col={portrait?col:undefined} aria-label={tr('Requests and quotes')}><BookingPageHeader ar={ar} idPrefix="client-booking" detailsLabel={tr('Booking fields')} value={activeTab} onChange={setBookingTab} hasBooking={Boolean(request)} hasQuote={Boolean(request?.journey.showsPrices)}>{request?.journey.clientCancellable&&<button type="button" className="booking-page-withdraw" onClick={async()=>{if(!window.confirm(tr('Withdraw this booking? This cancels the request. You can restore it from the Booking status afterwards.')))return;try{await onQuoteAction(request.id,'decline',{});}catch(error){window.alert(error.message||tr('Action failed.'));}}}>{tr('Withdraw booking')}</button>}</BookingPageHeader><div className="admin-booking-layout">
  <BookingRequestList requests={requests} selectedId={request?.id} onSelect={id=>{setSelectedId(id);setBookingTab('details');if(portrait)setCol('details');}} ar={ar} detailId="client-booking-detail" heading="Booking history"/>
  <section id="client-booking-detail" className="admin-booking-detail-column" aria-labelledby="client-booking-detail-title">
   {request?<div key={request.id} className="admin-booking-detail-body" data-view={activeTab} data-quote={request.journey.showsPrices?'on':'off'}>
     <aside className="booking-brief-heading booking-summary admin-booking-summary-aside" aria-label={tr('Booking summary')}>
      <div className="booking-summary-main">
     <div className="client-booking-identity"><div className="booking-summary-who"><h3>{request.customerName||tr('Your event')}</h3>{request.customerEmail&&<a href={`mailto:${request.customerEmail}`}>{request.customerEmail}</a>}</div><div className="booking-summary-foot"><div><span>{tr('Booking code')}</span><code>{request.requestNumber||request.id}</code></div></div></div>
       <ClientAvailabilityNotice request={request} onQuoteAction={onQuoteAction} token={authToken} ar={ar}/>
       {!request.journey.showsPrices&&['wait_for_revised_quote','none'].includes(request.journey.clientNext)&&<p>{request.journey.clientNext==='wait_for_revised_quote'?(ar?'استلمنا طلب التعديل. سيصلك عرض سعر محدّث.':'We received your change request. An updated quote will follow.'):request.journey.clientNext==='none'?(request.declinedBy?tr('This request was declined. Thank you for considering Echo Event Entertainment.'):tr('This request was cancelled.')):null}</p>}
      </div>
      <StatusSteps request={request} journey={request.journey} ar={ar} onClientStep={async to=>{if(!window.confirm(to==='restore'?tr('Restore this booking?'):tr('Go back to the quote decision?')))return;try{await onQuoteAction(request.id,'client-step-back',{to,quoteRevision:request.quoteRevision||0});}catch(error){window.alert(error.message||tr('Action failed.'));}}} onUndo={async index=>{if(!window.confirm(tr('Undo this modification?')))return;try{await onQuoteAction(request.id,'undo-modification',{index});}catch(error){window.alert(error.message||tr('Action failed.'));}}}/>
     </aside>
    <article className="admin-service-request-card" role="tabpanel" id="client-booking-details-panel" aria-labelledby="client-booking-details-tab" tabIndex={0} hidden={activeTab!=='details'}>
     <header className="booking-column-heading"><h3>{tr('Booking fields')}</h3></header>
     <div className="booking-detail-sections">{request.order?<BookingDraftReview stepped order={{...request.order,customer:{...request.order.customer,...customerNameParts({...request.order.customer,fullName:request.order.customer?.fullName||request.customerName}),email:request.order.customer?.email||request.customerEmail}}} snapshot ar={ar} edit={request.journey.step!==null?modifications.edit:null}/>:<section className="booking-detail-section is-wide"><h4>{tr('Booking details')}</h4><BookingCardFallback request={request} ar={ar}/></section>}</div>
     {!request.journey.showsPrices&&(request.journey.awaitingClient||request.journey.canNegotiate)&&<BookingNegotiation ar={ar} request={request} token={authToken} onQuoteAction={onQuoteAction}/>}
     {request.journey.isBooked&&<><PaymentsBlock ar={ar} request={request} token={authToken}/><div id="client-booking-planning"><PlanningForm ar={ar} request={request} onQuoteAction={onQuoteAction}/></div></>}
    {modifications.count>0&&<footer className="booking-fields-footer" aria-label="Pending booking changes"><BookingModificationActions modifications={modifications} ar={ar}/></footer>}
    </article>
    <section className="booking-files-panel" role="tabpanel" id="client-booking-files-panel" aria-labelledby="client-booking-files-tab" tabIndex={0} hidden={activeTab!=='files'}>{activeTab==='files'&&<BookingFiles requestId={request.id} token={authToken} ar={ar} order={request.order} edit={request.journey.step!==null?modifications.edit:null}/>}</section>
    {request.journey.showsPrices&&<aside className="booking-conversation-aside booking-quote-aside booking-quote-panel" aria-label={tr('Quote')} role="tabpanel" id="client-booking-quote-panel" aria-labelledby="client-booking-quote-tab" tabIndex={0} hidden={activeTab!=='quote'}><header className="booking-quote-head"><div className="booking-quote-head-actions" id={`quote-head-actions-${request.id}`}><QuoteActions request={request} onQuoteAction={onQuoteAction} ar={ar} pill/></div></header><BookingQuoteEditor request={request} draft={draft} totals={totals} ar={ar} editable={false}/>{(request.journey.awaitingClient||request.journey.canNegotiate)&&<BookingNegotiation ar={ar} request={request} token={authToken} onQuoteAction={onQuoteAction}/>}{request.journey.canRecordDeposit&&<DepositInstructions request={request} ar={ar}/>}{request.journey.clientNext==='contact_to_reactivate'&&<p>{tr('This quote has expired. Contact us to reactivate it.')}</p>}</aside>}
    {<aside className="client-booking-contact-aside" dir={ar?'rtl':'ltr'} aria-label={ar?'التواصل مع خليل':'Chat and calls with Khalil'}><CallChatPanel key={request.id} bookingId={request.id} request={request} token={authToken} ar={ar}/></aside>}
   </div>:<div className="admin-services-empty client-booking-empty"><span className="client-booking-empty-mark"><PackageCheck size={30} aria-hidden="true"/></span><h3>{tr('No service requests yet')}</h3><p>{tr('Build an event package, then submit it for a personalized quote.')}</p><a className="primary-button" href="/booking">{tr('EXPLORE SERVICES')}</a></div>}
  </section>
 </div></section>{topbar&&request&&createPortal(<ClientBookingHeaderActions request={request} token={authToken} onDelete={onQuoteAction}/>,topbar)}{portrait&&topbar&&createPortal(<nav className="aw-col-tabs" role="tablist" aria-label={tr('Booking columns')}>{COLS.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={col===id} disabled={!request} onClick={()=>setCol(id)}>{label.split(' ').slice(0,1).map(word=><span key="a">{word}</span>)}<span>{label.split(' ').slice(1).join(' ')}</span></button>)}</nav>,topbar)}</>;
}
function BookingCardFallback({request,ar}){
 return <BookingCardSummary request={request} ar={ar}/>;
}


export default function DashboardPage({ user, serviceRequests = [], onQuoteAction, authToken, activeView = 'bookings', bookingId='', onLogout, onProfileSaved, lang }) {
  const ar=false,// the dashboard is English only
  tr=text=>bookingText(text,ar);
  if(activeView==='overview'||activeView==='draft')activeView='bookings';
  if(activeView==='services')activeView='bookings';
  serviceRequests=serviceRequests.map(request=>({...request,journey:clientBookingJourney(request,ar)}));
  const confirmed = serviceRequests.filter(request => request.journey.isBooked);
  // Booking history (every booking as a card, no tabs) opens from the side menu; a card opens that booking in the tabbed Booking view.
  const showHistory=activeView==='bookings'&&typeof window!=='undefined'&&!bookingId&&!new URLSearchParams(window.location.search).get('booking');
  return <ClientWorkspace ar={ar} activeKey={['planning','payments','contact'].includes(activeView)?'bookings':activeView} user={user} onLogout={onLogout}>
    {activeView === 'planning' && <section className="cw-panel"><h1>{tr("Event planning")}</h1>{confirmed.length?confirmed.map(request=><article key={request.id}><h2>{request.requestNumber||tr("Your event")}</h2><PlanningForm ar={ar} request={request} onQuoteAction={onQuoteAction}/></article>):<p>{tr("Planning opens after confirmation.")}</p>}</section>}
    {activeView === 'payments' && <section className="cw-panel"><h1>{tr("Payments")}</h1>{confirmed.length?confirmed.map(request=><article key={request.id}><h2>{request.requestNumber||tr("Your event")}</h2><PaymentsBlock ar={ar} request={request} token={authToken}/></article>):<p>{tr("No payments to arrange yet.")}</p>}</section>}
    {activeView === 'contact' && <BookingContactPage requests={serviceRequests} bookingId={bookingId} token={authToken} ar={ar}/> }
    {activeView === 'meetings' && <MeetingPage embedded lang={{lang:'en'}} user={user} token={authToken} isSessionReady/>}
    {activeView === 'profile' && <ClientProfile ar={ar} user={user} token={authToken} onSaved={onProfileSaved} onDeleted={()=>window.location.replace('/login')} />}
    {activeView === 'conversations' && <BookingConversationHistory token={authToken}/>}
    {activeView === 'bookings' && <BookingReceiptNotice ar={ar}/>}
    {showHistory && <BookingHistory requests={serviceRequests}/>}
    {activeView === 'bookings' && !showHistory && <RequestedServices requests={serviceRequests} onQuoteAction={onQuoteAction} authToken={authToken} ar={ar} />}
  </ClientWorkspace>;
}
