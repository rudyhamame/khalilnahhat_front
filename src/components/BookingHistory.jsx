import {bookingPipelineSteps} from './BookingStatusPipeline';
const bookingStatusLabel=request=>bookingPipelineSteps(request,{audience:'client'}).path.at(-1)?.label||'';
import {bookingFieldValue} from '../lib/bookingPresentation';
import './bookingHistory.css';
import {splitBookingHistory} from '../lib/bookingHistory';
// Booking history: every booking as one card, no tabs. A card opens that booking in the Booking tab.
const when=value=>{const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?`${value}T12:00:00Z`:value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('en-CA',{dateStyle:'medium',timeZone:'America/Toronto'}).format(date):'';};
export default function BookingHistory({requests=[]}){
 const {active,past}=splitBookingHistory(requests);
 if(!requests.length)return <section className="booking-history"><header><h1>Booking history</h1></header><p className="booking-history-empty">No bookings yet.</p></section>;
 return <section className="booking-history" aria-label="Booking history">
  <header><h1>Booking history</h1><span>{requests.length} {requests.length===1?'booking':'bookings'}</span></header>
  {[["active","Active bookings",active],["past","Past bookings",past]].filter(([id,,items])=>id==='active'||items.length).map(([id,title,items])=><section className={`bh-group bh-group-${id}`} key={id} aria-labelledby={`bh-${id}-title`}><header><h2 id={`bh-${id}-title`}>{title}</h2><span>{items.length}</span></header>
  {items.length?<ul>{items.map(request=>{const order=request.order||{},event=order.event||request.event||{},type=event.title||(event.type?bookingFieldValue(order,'event.type',false,event.type):''),venue=event.venue?.name||event.venueName||'';
   return <li key={request.id}><a href={`/dashboard/bookings?booking=${encodeURIComponent(request.id)}`}>
    <span className="bh-code">{request.requestNumber||request.id}</span>
    <span className="bh-main"><strong>{type||'Your event'}</strong><small>{[when(event.date||event.eventDate),venue].filter(Boolean).join(' · ')||'Date to be confirmed'}</small></span>
    <span className="bh-status">{bookingStatusLabel(request)}</span>
    {when(request.createdAt)&&<span className="bh-created">Requested {when(request.createdAt)}</span>}
   </a></li>;})}</ul>:<p className="bh-group-empty">No active bookings.</p>}</section>)}
 </section>;
}
