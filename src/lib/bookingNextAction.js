export function bookingNextAction(request,{admin=false,pending=0,tab='details',ar=false}={}){
 const tr=(en,arabic)=>ar?arabic:en,j=request?.journey||{},status=request?.status,stage=request?.bookingStatus||j.clientStatus;
 const result=(label,arabic,actions=[])=>({label:tr(label,arabic),actions:actions.map(([id,en,arabic,primary=false])=>({id,label:tr(en,arabic),primary}))});
 if(!request)return null;
 if(status==='cancelled')return result('Booking closed','الحجز مغلق');
 if(pending)return result('Submit your changes','إرسال تعديلاتك');
 if(status==='expired')return admin?result('Reactivate the quote','إعادة تفعيل العرض',j.extendable?[['reactivate','Reactivate quote','إعادة تفعيل العرض',true]]:[]):result('Contact the team','التواصل مع الفريق',[['contact','Chat with Echo','محادثة إيكو',true]]);
 if(j.isBooked||stage==='booked')return result(admin?'Prepare the event':'Plan your event',admin?'تجهيز المناسبة':'تخطيط مناسبتك',[['planning',admin?'Event planning':'Plan event','تخطيط المناسبة',true]]);
 if(admin){
  if(stage==='deposit_sent')return result('Verify and record the deposit','التحقق من العربون وتسجيله',[['deposit','Record deposit','تسجيل العربون',true]]);
  if(j.canRecordDeposit||status==='accepted'||stage==='deposit_paid')return result('Record or review the deposit','تسجيل العربون أو مراجعته',[['deposit','Record deposit','تسجيل العربون',true]]);
  if(['requested','modified'].includes(stage)||status==='pending'&&!stage)return result('Check date availability','التحقق من توافر التاريخ',j.repriceable?[['confirmDate','Confirm date','تأكيد التاريخ',true],['unavailable','Not available','غير متاح']]:[]);
  if(stage==='unavailable')return result('Discuss another date','مناقشة تاريخ آخر',[...(j.repriceable?[['confirmDate','Confirm date','تأكيد التاريخ',true]]:[]),['contact','Chat with client','محادثة العميل']]);
  if(status==='changes_requested'||j.adminNext==='publish_revised_quote')return result('Review and send a revised quote','مراجعة وإرسال عرض محدّث',j.repriceable?[[tab==='quote'?'sendQuote':'quote',tab==='quote'?'Send revised quote':'Review changes',tab==='quote'?'إرسال العرض المحدّث':'مراجعة التعديلات',true]]:[]);
  if(stage==='available')return result('Prepare and send the quote','إعداد وإرسال عرض السعر',j.repriceable?[[tab==='quote'?'sendQuote':'quote',tab==='quote'?'Send quote':'Prepare quote',tab==='quote'?'إرسال العرض':'إعداد العرض',true]]:[]);
  if(j.awaitingClient||stage==='quote_ready')return result('Await the client’s decision','انتظار قرار العميل',[[tab==='quote'&&j.repriceable?'sendQuote':'quote',tab==='quote'&&j.repriceable?'Update sent quote':'View quote',tab==='quote'&&j.repriceable?'تحديث العرض المرسل':'عرض السعر']]);
 }else{
  if(stage==='deposit_sent')return result('Await deposit verification','انتظار التحقق من العربون');
  if(stage==='unavailable'&&j.canDiscussAvailability)return result('Choose another date or meet','اختيار تاريخ آخر أو اجتماع',[['reschedule','Suggest another date','اقتراح تاريخ آخر',true],['meeting','Book a meeting','حجز اجتماع']]);
  if(j.canRecordDeposit||j.clientNext==='pay_deposit')return result('Pay the deposit','دفع العربون',[['deposit','Payment instructions','تعليمات الدفع',true]]);
  if(j.awaitingClient)return result('Review your quote','مراجعة عرض السعر',[['quote','View quote','عرض السعر'],['acceptQuote','Accept quote','قبول العرض',true],...(j.canNegotiate?[['negotiate','Request changes','طلب تعديلات']]:[])]);
  if(j.clientNext==='wait_for_revised_quote')return result('Await the revised quote','انتظار العرض المحدّث');
  if(stage==='deposit_paid')return result('Await booking confirmation','انتظار تأكيد الحجز');
  if(stage==='available')return result('Await your quote','انتظار عرض السعر');
  if(['requested','modified'].includes(stage)||status==='pending')return result('Await the availability check','انتظار التحقق من التوافر');
 }
 return result('No action required','لا يوجد إجراء مطلوب');
}
