import {bookingWorkflowState} from './clientBookingJourney.js';
export function bookingNextAction(request,{admin=false,pending=0,ar=false}={}){
 const tr=(en,arabic)=>ar?arabic:en,j=bookingWorkflowState(request||{}),stage=j.stage;
 const result=(label,arabic,actions=[])=>({label:tr(label,arabic),actions:actions.map(([id,en,arabic,primary=false])=>({id,label:tr(en,arabic),primary}))});
 if(!request)return null;
 if(j.closed)return result('Booking closed','الحجز مغلق');
 if(pending)return result('Submit your changes','إرسال تعديلاتك');
 if(j.expired)return admin?result('Reactivate the quote','إعادة تفعيل العرض',j.extendable?[['reactivate','Reactivate quote','إعادة تفعيل العرض',true]]:[]):result('Contact the team','التواصل مع الفريق',[['contact','Chat with Echo','محادثة إيكو',true]]);
 if(j.isBooked||stage==='booked')return result('','',[]);
 if(admin){
  if(stage==='deposit_sent')return result('Verify and record the deposit','التحقق من العربون وتسجيله',[['deposit','Record deposit','تسجيل العربون',true]]);
  if(j.canRecordDeposit||stage==='deposit_paid')return result('Record or review the deposit','تسجيل العربون أو مراجعته',[['deposit','Record deposit','تسجيل العربون',true]]);
  if(j.needsAvailability)return result('Check date availability','التحقق من توافر التاريخ',j.repriceable?[['confirmDate','Confirm date','تأكيد التاريخ',true],['unavailable','Not available','غير متاح']]:[]);
  if(stage==='unavailable')return result('Discuss another date','مناقشة تاريخ آخر',[...(j.repriceable?[['confirmDate','Confirm date','تأكيد التاريخ',true]]:[]),['contact','Chat with client','محادثة العميل']]);
  if(j.needsRevision)return result('Prepare the revised quote','إعداد عرض محدّث',j.repriceable?[['quote','Prepare quote','إعداد العرض',true]]:[]);
  if(stage==='available')return result('Meet with the client, then confirm completion','اجتمع بالعميل ثم أكد اكتمال الاجتماع',j.repriceable?[['completeMeeting','Confirm meeting done','تأكيد اكتمال الاجتماع',true],['contact','Chat with client','محادثة العميل']]:[]);
  if(stage==='meeting_completed')return result('Prepare the quote','إعداد عرض السعر',j.repriceable?[['quote','Prepare quote','إعداد العرض',true]]:[]);
  if(j.awaitingClient||stage==='quote_ready')return result('Await the client’s decision','انتظار قرار العميل',[['quote',j.repriceable?'Edit quote':'View quote',j.repriceable?'تعديل العرض':'عرض السعر']]);
 }else{
  if(stage==='deposit_sent')return result('Await deposit verification','انتظار التحقق من العربون');
  if(stage==='unavailable'&&j.canDiscussAvailability)return result('Choose another date or meet','اختيار تاريخ آخر أو اجتماع',[['reschedule','Suggest another date','اقتراح تاريخ آخر',true],['meeting','Book a meeting','حجز اجتماع']]);
  if(stage==='deposit_paid')return result('Await booking confirmation','انتظار تأكيد الحجز');
  if(j.canRecordDeposit||j.clientNext==='pay_deposit')return result('Pay the deposit','دفع العربون',[['deposit','Payment instructions','تعليمات الدفع',true]]);
  if(j.awaitingClient)return result('Review your quote','مراجعة عرض السعر',[['quote','View quote','عرض السعر'],['acceptQuote','Accept quote','قبول العرض',true],...(j.canNegotiate?[['negotiate','Request changes','طلب تعديلات']]:[])]);
  if(j.clientNext==='wait_for_revised_quote')return result('Await the revised quote','انتظار العرض المحدّث');
  if(stage==='deposit_paid')return result('Await booking confirmation','انتظار تأكيد الحجز');
  if(stage==='available')return result('Schedule a meeting with Echo','حدد اجتماعاً مع إيكو',[['meeting','Schedule meeting','حجز اجتماع',true]]);
  if(stage==='meeting_completed')return result('Await your quote','انتظار عرض السعر');
  if(j.needsAvailability)return result('Await the availability check','انتظار التحقق من التوافر');
 }
 return result('No action required','لا يوجد إجراء مطلوب');
}
