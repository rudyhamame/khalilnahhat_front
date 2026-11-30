import {bookingText} from '../lib/bookingUiText';
import {bookingPipelineSteps} from './BookingStatusPipeline';
// The booking's current status under its code: the last step of its Booking status (what happened last), in the audience's wording.
const statusLabel=(request,audience,ar)=>{const {path}=bookingPipelineSteps(request,{ar,audience});return path.at(-1)?.label||'';};
export default function BookingRequestList({requests,selectedId,onSelect,ar=false,countLabel,detailId='admin-booking-detail',heading,audience=''}){
 const tr=text=>bookingText(text,ar);
 return <aside className="admin-booking-list" aria-label={heading||tr('Booking requests')}>
  <header><h2>{heading||tr('Booking requests')}</h2><span className="admin-services-count">{countLabel||(ar?`${requests.length} طلب`:`${requests.length} REQUEST${requests.length===1?'':'S'}`)}</span></header>
  <nav aria-label={tr('Choose a booking request')}>{requests.map(request=><button key={request.id} type="button" className="admin-booking-list-item admin-booking-list-code" aria-current={selectedId===request.id?'true':undefined} aria-controls={detailId} onClick={()=>onSelect(request.id)}><span className="admin-booking-list-number">{request.requestNumber||request.id}</span>{audience&&statusLabel(request,audience,ar)&&<small className="admin-booking-list-status">{statusLabel(request,audience,ar)}</small>}</button>)}{!requests.length&&<p className="admin-booking-list-empty">{tr('No booking requests yet.')}</p>}</nav>
 </aside>;
}
