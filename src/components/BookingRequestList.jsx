import {bookingText} from '../lib/bookingUiText';
import journeyContract from '../lib/bookingJourneyContract.json' with {type:'json'};
// The booking's current status under its code: the shared contract's wording for the audience.
const statusLabel=(request,audience,ar)=>{const stage=journeyContract.clientStages[request.bookingStatus||request.journey?.clientStatus]||(request.status==='cancelled'?journeyContract.clientStages.cancelled_by_client:null);if(!stage)return '';return audience==='client'?(ar?stage.labelAr||stage.label:stage.label):(ar?stage.adminLabelAr||stage.labelAr||stage.label:stage.adminLabel||stage.label);};
export default function BookingRequestList({requests,selectedId,onSelect,ar=false,countLabel,detailId='admin-booking-detail',heading,audience=''}){
 const tr=text=>bookingText(text,ar);
 return <aside className="admin-booking-list" aria-label={heading||tr('Booking requests')}>
  <header><h2>{heading||tr('Booking requests')}</h2><span className="admin-services-count">{countLabel||(ar?`${requests.length} طلب`:`${requests.length} REQUEST${requests.length===1?'':'S'}`)}</span></header>
  <nav aria-label={tr('Choose a booking request')}>{requests.map(request=><button key={request.id} type="button" className="admin-booking-list-item admin-booking-list-code" aria-current={selectedId===request.id?'true':undefined} aria-controls={detailId} onClick={()=>onSelect(request.id)}><span className="admin-booking-list-number">{request.requestNumber||request.id}</span>{audience&&statusLabel(request,audience,ar)&&<small className="admin-booking-list-status">{statusLabel(request,audience,ar)}</small>}</button>)}{!requests.length&&<p className="admin-booking-list-empty">{tr('No booking requests yet.')}</p>}</nav>
 </aside>;
}
