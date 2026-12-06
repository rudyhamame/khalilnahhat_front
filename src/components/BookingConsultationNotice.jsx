import {useState} from 'react';
import {ArrowUpRight,CalendarDays,CheckCircle2} from 'lucide-react';
import BookMeetingDialog from '../echo/BookMeetingDialog';
import './bookingConsultationNotice.css';

export default function BookingConsultationNotice({request,token,ar=false}){
 const [open,setOpen]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('meeting')==='planning');
 const stage=request.journey?.clientStatus;
 if(!['available','meeting_completed'].includes(stage))return null;
 const completed=stage==='meeting_completed',tr=(en,arabic)=>ar?arabic:en;
 const Icon=completed?CheckCircle2:CalendarDays;
 return <section className={`booking-consultation-notice${completed?' is-completed':''}`} aria-label={tr('Booking meeting','اجتماع الحجز')}>
  <header><span className="booking-consultation-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.7}/></span><div><small>{completed?tr('What happens next','الخطوة التالية'):tr('Your next step','خطوتك التالية')}</small><h4>{completed?tr('Meeting completed','اكتمل الاجتماع'):tr('Let’s discuss your booking','لنناقش حجزك')}</h4></div></header>
  <p>{completed?tr('Echo has confirmed your meeting is completed. Please wait for your quote; we’ll notify you when it is ready to review and accept.','أكد إيكو اكتمال الاجتماع. يرجى انتظار عرض السعر؛ سنبلغك عندما يصبح جاهزاً للمراجعة والقبول.'):tr('Your date is available. Schedule a meeting with Echo to discuss your booking in more detail before we prepare your quote.','تاريخ حجزك متاح. حدد اجتماعاً مع إيكو لمناقشة حجزك بالتفصيل قبل إعداد عرض السعر.')}</p>
  {!completed&&<><button type="button" className="booking-consultation-action" aria-haspopup="dialog" onClick={()=>setOpen(true)}><span>{tr('Schedule / manage meeting','حجز الاجتماع أو إدارته')}</span><ArrowUpRight size={17} aria-hidden="true"/></button>{open&&<BookMeetingDialog key={request.id} request={request} token={token} ar={ar} onClose={()=>setOpen(false)}/>}</>}
 </section>;
}
