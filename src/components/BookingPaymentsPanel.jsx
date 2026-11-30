import {bookingPayments} from '../lib/bookingPayments';
import {bookingMoney} from '../lib/bookingUiText';
import {DepositInstructions} from './ClientBookingQuoteActions';
import {PaymentsBlock} from '../echo/ClientExtras';

export default function BookingPaymentsPanel({request,token,ar=false,onQuoteAction}){
 const {total,received,balance,depositDue}=bookingPayments(request),tr=(en,arabic)=>ar?arabic:en;
 const needsDeposit=depositDue>0&&!request.journey?.isBooked;
 return <div className="booking-payments-content" dir={ar?'rtl':'ltr'}>
  <header><h3>{tr('Payments','المدفوعات')}</h3><p>{tr('Track your deposit, balance and payment receipts.','تابع العربون والرصيد وإيصالات الدفع.')}</p></header>
  <dl className="booking-payment-summary">
   {[[tr('Booking total','إجمالي الحجز'),total],[tr('Payments received','الدفعات المستلمة'),received],[tr('Remaining balance','الرصيد المتبقي'),balance]].map(([label,amount])=><div key={label}><dt>{label}</dt><dd><bdi>{bookingMoney(amount,ar)}</bdi></dd></div>)}
  </dl>
  {needsDeposit?<DepositInstructions request={{...request,deposit:depositDue}} ar={ar} onQuoteAction={onQuoteAction}/>:<p className="booking-payment-next" role="status">{balance===0?tr('Paid in full. No further payment is due.','تم السداد بالكامل. لا توجد دفعات أخرى مستحقة.'):received>0?tr('Your deposit has been recorded. Pay the remaining balance using the agreed payment schedule.','تم تسجيل العربون. ادفع الرصيد المتبقي وفق جدول الدفع المتفق عليه.'):tr('No deposit is required. Follow the agreed payment schedule for your balance.','لا يلزم عربون. اتبع جدول الدفع المتفق عليه لسداد الرصيد.')}</p>}
  <section className="booking-payment-history" aria-label={tr('Payment history','سجل المدفوعات')}><h4>{tr('Payment history','سجل المدفوعات')}</h4><PaymentsBlock request={request} token={token} ar={ar} showSummary={false} showInstructions={!needsDeposit}/></section>
 </div>;
}
