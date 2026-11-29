import {useEventOrder} from './eventOrderContext';
import {ArrowUpRight,CheckCircle2} from 'lucide-react';
import './submittedBookingNotice.css';

// Submitted bookings are managed in the client dashboard, never in the new-booking steps.
export default function SubmittedBookingNotice({ar=false}){
 const ctx=useEventOrder(),request=ctx?.pendingRequest,receipt=ctx?.lastSubmission;
 if(!request&&!receipt)return null;
 const tr=(en,arabic)=>ar?arabic:en;
 const href=request?.id?`/dashboard/bookings?booking=${encodeURIComponent(request.id)}`:'/dashboard/bookings';
 const code=request?.requestNumber||request?.confirmationCode||receipt?.reference;
 return <section className="submitted-notice submitted-booking-done" role="status" dir={ar?'rtl':'ltr'}>
  <CheckCircle2 size={36} strokeWidth={1.5} aria-hidden="true"/>
  <h2>{tr('Your booking request has been sent','تم إرسال طلب حجزك')}</h2>
  {code&&<p className="submitted-booking-code">{tr('Booking ID','رقم الحجز')}: <strong dir="ltr">{code}</strong></p>}
  <p>{tr('You can view, edit, or delete your booking from your client dashboard.','يمكنك عرض حجزك أو تعديله أو حذفه من لوحة تحكم العميل.')}</p>
  <a className="submitted-booking-dashboard" href={href}>{tr('Open client dashboard','فتح لوحة تحكم العميل')}<ArrowUpRight size={16} aria-hidden="true"/></a>
 </section>;
}
