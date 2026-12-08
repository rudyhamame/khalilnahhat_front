import {useTree} from '../lib/tree';
import {revealBookingStatus} from '../lib/bookingStatusNavigation';
import BookingPaymentsPanel from './BookingPaymentsPanel';
import {moveBookingTab} from '../lib/bookingTabNavigation';
import BookingHistory from './BookingHistory';
import {QuoteActions,DepositInstructions} from './ClientBookingQuoteActions';
export {DepositInstructions} from './ClientBookingQuoteActions';
import ClientBookingHeaderActions from './ClientBookingHeaderActions';
import useBookingModifications from './useBookingModifications';
import BookingModificationActions from './BookingModificationActions';
import MeetingPage from '../echo/MeetingPage';
import BookingConsultationNotice from './BookingConsultationNotice';
import BookMeetingDialog from '../echo/BookMeetingDialog';
import CallChatPanel from '../echo/CallChatPanel';
import BookingContactPage from './BookingContactPage';
import BookingPageHeader from './BookingPageHeader';
import BookingCardSummary from './BookingCardSummary';
import {customerNameParts} from '../lib/eventOrderCore.mjs';
import BookingStatusPipeline from './BookingStatusPipeline';
import BookingQuoteEditor from './BookingQuoteEditor';
import './adminBookingContact.css';
import './adminBookingRequests.css';
import './clientBookingRequests.css';
import {ClientAvailabilityNotice} from './BookingAvailability';
import {bookingText} from '../lib/bookingUiText';
import BookingNegotiation from './BookingNegotiation';
import {clientBookingJourney} from '../lib/clientBookingJourney';
import {PackageCheck} from 'lucide-react';
import {buildQuoteDraft,quoteDraftTotals} from '../lib/bookingQuoteDraft';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PaymentsBlock, PlanningForm } from '../echo/ClientExtras';
import ClientProfile from './ClientProfile';
import ClientWorkspace from './ClientWorkspace';
import BookingConversationHistory from './BookingConversationHistory';
import BookingDraftReview from './BookingDraftReview';
import BookingFiles from './BookingFiles';
import BookingReceiptNotice from '../echo/BookingReceiptNotice';
import '../echo/bookingConfirmation.css';





// Where a request is on its way. The labels, order and current step all come from the server's journey (booking-journey.js).
// When each status was reached, from the booking's own timestamps.
function StatusSteps({ journey, request, ar=false, onUndo, onClientStep, onQuoteAction, onNavigate }) {
  if (journey.step === null && !journey.branches?.cancelled) return <p className={`dashboard-status-end is-${journey.status}`}>{journey.label}</p>;
  const stage=journey.clientStatus,tr=(en,arabic)=>ar?arabic:en,actions=[];
  if(journey.showsPrices)actions.push(['quote',tr('View quote','عرض السعر')]);
  if(journey.showsPrices&&(request.acceptedAt||journey.canRecordDeposit||journey.isBooked))actions.push(['deposit',journey.canRecordDeposit?tr('Payment instructions','تعليمات الدفع'):tr('View payments','عرض الدفعات')]);
  if(['available','unavailable'].includes(stage)&&journey.canScheduleMeeting)actions.push(['meeting',tr('Schedule / manage meeting','حجز الاجتماع أو إدارته')]);
  if(['unavailable','quote_expired','meeting_completed'].includes(stage))actions.push(['contact',tr('Chat with Echo','محادثة إيكو')]);
  return <BookingStatusPipeline request={request} ar={ar} audience="client" datePlacement="below-title" renderStepExtra={(key,i,now)=>i===now?<>
    {actions.length>0&&<span className="bsp-client-actions">{actions.map(([id,label])=><button key={id} type="button" className="bsp-client-action" onClick={()=>onNavigate(id)}>{label}<span aria-hidden="true">↗</span></button>)}</span>}
    {key.startsWith('quote_accepted-')&&journey.canRecordDeposit&&<DepositInstructions request={request} ar={ar} compact onQuoteAction={onQuoteAction}/>}
   </>:null} onUndo={onUndo} onClientStep={onClientStep}/>;
}

function RequestedServices({requests,onQuoteAction:performQuoteAction,authToken,ar=false}){
 async function onQuoteAction(...args){const result=await performQuoteAction(...args);if(result!==false){setBookingTab('details');setCol('status');revealBookingStatus('.client-booking-requests');}return result;}
 const tr=text=>bookingText(text,ar);
 const {catalog,equipment}=useTree();
 const [selectedId]=useState(()=>typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('booking')||'');
 const savedRequest=requests.find(request=>request.id===selectedId)||requests[0];
 const modifications=useBookingModifications(savedRequest,onQuoteAction,{token:authToken,ar});
 const request=savedRequest?{...savedRequest,order:modifications.order}:undefined;
 const [portrait,setPortrait]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(orientation: portrait), (pointer: coarse) and (max-width: 1366px)').matches);
 useEffect(()=>{const query=window.matchMedia('(orientation: portrait), (pointer: coarse) and (max-width: 1366px)'),update=()=>setPortrait(query.matches);update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
 const [bookingTab,setBookingTab]=useState('details');
 const [meetingOpen,setMeetingOpen]=useState(false);
 // Portrait: each column of the Booking tab is a full-size tab, and the tabs sit in the dashboard header.
 const [col,setCol]=useState('status'),[topbar,setTopbar]=useState(null);
 useEffect(()=>{setTopbar(document.querySelector('.aw-topbar'));},[]);
 const COLS=[['status',tr('Booking status')],['details',tr('Booking details')],['chat',tr('Meet Echo')]];
 const hasDeposit=Boolean(request?.journey.showsPrices&&(request.acceptedAt||request.journey.canRecordDeposit||request.journey.isBooked));
 const activeTab=bookingTab==='deposit'&&hasDeposit?'deposit':bookingTab==='files'&&request?'files':bookingTab==='quote'&&request?.journey.showsPrices?'quote':'details';
 const draft=request?buildQuoteDraft(request,null,null,{editable:false}):null;
 // Equipment is counted once (through the Equipment Rental line); computed here from the quote lines so the numbers stay right whichever server version answered.
 const totals=draft?quoteDraftTotals(draft):null;
 const navigateBooking=target=>{
  if(target==='meeting'){setMeetingOpen(true);return;}
  if(target==='contact')setCol('chat');else{setBookingTab(target);setCol('details');}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const node=document.querySelector(target==='contact'?'.client-booking-contact-aside .meeting-chat-compose input,.client-booking-contact-aside textarea':`#client-booking-${target}-panel`);
   node?.focus({preventScroll:true});node?.scrollIntoView({block:'nearest',behavior:'smooth'});
  }));
 };
 return <><section className="client-booking-requests" data-col={portrait?col:undefined} aria-label={tr('Requests and quotes')}>{portrait&&<nav className="aw-col-tabs is-inline" role="tablist" aria-label={tr('Booking columns')} onKeyDown={event=>moveBookingTab(event,ar)}>{COLS.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={col===id} tabIndex={col===id?0:-1} disabled={!request} onClick={()=>setCol(id)}>{label}</button>)}</nav>}<BookingPageHeader ar={ar} idPrefix="client-booking" detailsLabel={tr('Booking fields')} value={activeTab} onChange={navigateBooking} hasBooking={Boolean(request)} hasQuote={Boolean(request?.journey.showsPrices)} showDeposit hasDeposit={hasDeposit}></BookingPageHeader><div className="admin-booking-layout">
  
  <section id="client-booking-detail" className="admin-booking-detail-column" aria-labelledby="client-booking-detail-title">
   {request?<div key={request.id} className="admin-booking-detail-body" data-view={activeTab} data-quote={request.journey.showsPrices?'on':'off'}>
     <aside className="booking-brief-heading booking-summary admin-booking-summary-aside" aria-label={tr('Booking summary')}>
      <div className="booking-summary-main">
     <div className="client-booking-identity"><div className="booking-summary-who"><h3>{request.customerName||tr('Your event')}</h3>{request.customerEmail&&<a href={`mailto:${request.customerEmail}`}>{request.customerEmail}</a>}</div><div className="booking-summary-foot"><div><span>{tr('Booking code')}</span><code>{request.requestNumber||request.id}</code></div></div></div>
       <BookingConsultationNotice request={request} token={authToken} ar={ar}/>
       <ClientAvailabilityNotice request={request} onQuoteAction={onQuoteAction} token={authToken} ar={ar}/>
       {!request.journey.showsPrices&&['wait_for_revised_quote','none'].includes(request.journey.clientNext)&&<p>{request.journey.clientNext==='wait_for_revised_quote'?(ar?'استلمنا طلب التعديل. سيصلك عرض سعر محدّث.':'We received your change request. An updated quote will follow.'):request.journey.clientNext==='none'?(request.declinedBy?tr('This request was declined. Thank you for considering Echo Event Entertainment.'):tr('This request was cancelled.')):null}</p>}
      </div>
      <StatusSteps onNavigate={navigateBooking} onQuoteAction={onQuoteAction} request={request} journey={request.journey} ar={ar} onClientStep={async to=>{if(!window.confirm(to==='restore'?tr('Restore this booking?'):tr('Go back to the quote decision?')))return;try{await onQuoteAction(request.id,'client-step-back',{to,quoteRevision:request.quoteRevision||0});}catch(error){window.alert(error.message||tr('Action failed.'));}}} onUndo={async index=>{if(!window.confirm(tr('Undo this modification?')))return;try{await onQuoteAction(request.id,'undo-modification',{index});}catch(error){window.alert(error.message||tr('Action failed.'));}}}/>
     </aside>
    {activeTab==='details'&&<article className="admin-service-request-card" role="tabpanel" id="client-booking-details-panel" aria-labelledby="client-booking-details-tab" tabIndex={0} hidden={activeTab!=='details'}>
     <div className="booking-detail-sections">{request.order?<BookingDraftReview stepped order={{...request.order,customer:{...request.order.customer,...customerNameParts({...request.order.customer,fullName:request.order.customer?.fullName||request.customerName}),email:request.order.customer?.email||request.customerEmail}}} snapshot ar={ar} edit={request.journey.step!==null&&!(request.depositSentAt&&!request.journey.hasPayments&&!request.journey.isBooked)?modifications.edit:null}/>:<section className="booking-detail-section is-wide"><h4>{tr('Booking details')}</h4><BookingCardFallback request={request} ar={ar}/></section>}</div>
     {!request.journey.showsPrices&&(request.journey.awaitingClient||request.journey.canNegotiate)&&<BookingNegotiation ar={ar} request={request} token={authToken} onQuoteAction={onQuoteAction}/>}
    {modifications.count>0&&<footer className="booking-fields-footer" aria-label="Pending booking changes"><BookingModificationActions modifications={modifications} ar={ar}/></footer>}
    </article>}
    <section className="booking-files-panel" role="tabpanel" id="client-booking-files-panel" aria-labelledby="client-booking-files-tab" tabIndex={0} hidden={activeTab!=='files'}>{activeTab==='files'&&<BookingFiles requestId={request.id} token={authToken} ar={ar} order={request.order} edit={request.journey.step!==null&&!(request.depositSentAt&&!request.journey.hasPayments&&!request.journey.isBooked)?modifications.edit:null}/>}{activeTab==='files'&&modifications.count>0&&<footer className="booking-fields-footer" aria-label="Pending booking changes"><BookingModificationActions modifications={modifications} ar={ar}/></footer>}</section>
    {request.journey.showsPrices&&<aside className="booking-conversation-aside booking-quote-aside booking-quote-panel" aria-label={tr('Quote')} role="tabpanel" id="client-booking-quote-panel" aria-labelledby="client-booking-quote-tab" tabIndex={0} hidden={activeTab!=='quote'}><header className="booking-quote-head"><div className="booking-quote-head-actions" id={`quote-head-actions-${request.id}`}><QuoteActions request={request} onQuoteAction={onQuoteAction} ar={ar} pill/></div></header><BookingQuoteEditor tabbed catalog={catalog} equipment={equipment} request={request} draft={draft} totals={totals} ar={ar} editable={false}/>{(request.journey.awaitingClient||request.journey.canNegotiate)&&<BookingNegotiation ar={ar} request={request} token={authToken} onQuoteAction={onQuoteAction}/>}{request.journey.clientNext==='contact_to_reactivate'&&<p>{tr('This quote has expired. Contact us to reactivate it.')}</p>}</aside>}
    {hasDeposit&&<section className="booking-deposit-panel" role="tabpanel" id="client-booking-deposit-panel" aria-labelledby="client-booking-deposit-tab" tabIndex={0} hidden={activeTab!=='deposit'}>
     <BookingPaymentsPanel request={request} token={authToken} ar={ar} onQuoteAction={onQuoteAction}/>
    </section>}
    {<aside className="client-booking-contact-aside" dir={ar?'rtl':'ltr'} aria-label={ar?'التواصل مع خليل':'Chat and calls with Khalil'}><CallChatPanel key={request.id} bookingId={request.id} request={request} token={authToken} ar={ar}/></aside>}
   </div>:<div className="admin-services-empty client-booking-empty"><span className="client-booking-empty-mark"><PackageCheck size={30} aria-hidden="true"/></span><h3>{tr('No service requests yet')}</h3><p>{tr('Build an event package, then submit it for a personalized quote.')}</p><a className="primary-button" href="/booking">{tr('EXPLORE SERVICES')}</a></div>}
  </section>
 </div></section>{meetingOpen&&request&&<BookMeetingDialog key={request.id} request={request} token={authToken} ar={ar} onClose={()=>setMeetingOpen(false)}/>}{topbar&&request&&createPortal(<ClientBookingHeaderActions request={request} token={authToken} onDelete={onQuoteAction}/>,topbar)}</>;
}
function BookingCardFallback({request,ar}){
 return <BookingCardSummary request={request} ar={ar}/>;
}


const ClientRoomPage=lazy(()=>import('./ClientRoomPage'));

export default function DashboardPage({ user, serviceRequests = [], onQuoteAction, authToken, activeView = 'bookings', bookingId='', onLogout, onProfileSaved, lang }) {
  const ar=false,// the dashboard is English only
  tr=text=>bookingText(text,ar);
  if(activeView==='overview'||activeView==='draft')activeView='bookings';
  if(activeView==='services')activeView='bookings';
  serviceRequests=serviceRequests.map(request=>({...request,journey:clientBookingJourney(request,ar)}));
  const confirmed = serviceRequests.filter(request => request.journey.isBooked);
  // Booking history (every booking as a card, no tabs) opens from the side menu; a card opens that booking in the tabbed Booking view.
  const showHistory=activeView==='bookings'&&typeof window!=='undefined'&&!bookingId&&!new URLSearchParams(window.location.search).get('booking');
  return <ClientWorkspace ar={ar} activeKey={['planning','payments','contact','meetings'].includes(activeView)?'bookings':activeView} user={user} onLogout={onLogout}>
    {activeView === 'planning' && <section className="cw-panel"><h1>{tr("Event planning")}</h1>{confirmed.length?confirmed.map(request=><article key={request.id}><h2>{request.requestNumber||tr("Your event")}</h2><PlanningForm ar={ar} request={request} onQuoteAction={onQuoteAction}/></article>):<p>{tr("Planning opens after confirmation.")}</p>}</section>}
    {activeView === 'payments' && <section className="cw-panel"><h1>{tr("Payments")}</h1>{confirmed.length?confirmed.map(request=><article key={request.id}><h2>{request.requestNumber||tr("Your event")}</h2><PaymentsBlock ar={ar} request={request} token={authToken}/></article>):<p>{tr("No payments to arrange yet.")}</p>}</section>}
    {activeView === 'contact' && <BookingContactPage requests={serviceRequests} bookingId={bookingId} token={authToken} ar={ar}/> }
    {activeView === 'meetings' && <MeetingPage embedded lang={{lang:'en'}} user={user} token={authToken} isSessionReady/>}
    {activeView === 'room' && <Suspense fallback={<p role="status">Loading your room…</p>}><ClientRoomPage user={user} token={authToken}/></Suspense>}
    {activeView === 'profile' && <ClientProfile ar={ar} user={user} token={authToken} onSaved={onProfileSaved} onDeleted={()=>window.location.replace('/login')} />}
    {activeView === 'conversations' && <BookingConversationHistory token={authToken}/>}
    {activeView === 'bookings' && <BookingReceiptNotice ar={ar}/>}
    {showHistory && <BookingHistory requests={serviceRequests}/>}
    {activeView === 'bookings' && !showHistory && <RequestedServices requests={serviceRequests} onQuoteAction={onQuoteAction} authToken={authToken} ar={ar} />}
  </ClientWorkspace>;
}
