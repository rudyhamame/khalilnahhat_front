import {useState} from 'react';
import {Check} from 'lucide-react';
import {bookingText,bookingMoney} from '../lib/bookingUiText';
import {bookingWorkflowState} from '../lib/clientBookingJourney';

export function QuoteActions({ request, onQuoteAction, ar=false, pill=false }) {
  const tr=text=>bookingText(text,ar);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!bookingWorkflowState(request).awaitingClient||bookingWorkflowState(request).expired) return null;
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
  if (pill) return <>{!request.offerDeclinedAt?<button type="button" className="booking-heading-decline" disabled={busy} onClick={decline}>{tr("DECLINE OFFER")}</button>:null}<button type="button" className="booking-heading-accept" disabled={busy} onClick={accept} title={error||undefined}><Check size={16} aria-hidden="true"/>{tr("ACCEPT QUOTE")}</button>{error&&<p role="alert">{error}</p>}</>;
  return (
    <div className="dashboard-quote-actions">
      <button type="button" className="primary-button" disabled={busy} onClick={accept}>{tr("ACCEPT QUOTE")}</button>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}

export function DepositInstructions({request,ar=false,compact=false,onQuoteAction}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reported,setReported]=useState(false);
 const [reportScope,setReportScope]=useState(null);
 const scope=`${request.id}:${request.quoteRevision||0}`;
 const sent=Boolean(request.depositSentAt||(reported&&reportScope===scope));
 const report=async()=>{if(busy||sent)return;setBusy(true);setError('');try{await onQuoteAction(request.id,'deposit-sent',{quoteRevision:request.quoteRevision||0,confirmation:'DEPOSIT_SENT'});setReportScope(scope);setReported(true);}catch(failure){setError(failure.message||'Could not notify the team. Please retry.');}finally{setBusy(false);}};
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const hasTransfer=request.paymentOptions?.includes('etransfer')&&request.etransferEmail;
 return <section className={`booking-deposit-card${compact?' is-compact':''}`} aria-label={ar?'تعليمات دفع العربون':'Deposit instructions'} dir={ar?'rtl':'ltr'}>
  <header><span className="booking-deposit-label">{ar?'العربون المطلوب':'Deposit due'}</span><strong className="booking-deposit-amount"><bdi>{money(request.deposit)}</bdi></strong></header>
  <p className="booking-deposit-intro">{ar?'تم قبول عرضك. ادفع العربون لتأكيد الحجز وحجز موعدك.':'Your quote is accepted. Pay the deposit to confirm your booking and reserve your date.'}</p>
  <dl className="booking-deposit-details">
   {!!request.paymentOptions?.length&&<div><dt>{tr('Payment options')}</dt><dd className="booking-deposit-methods">{request.paymentOptions.map(method=><span key={method}>{tr(({etransfer:'E-transfer',cheque:'Cheque',bank_transfer:'Bank transfer',other:'Other'})[method]||method)}</span>)}</dd></div>}
   {hasTransfer&&<div><dt>{tr('Send the e-transfer to')}</dt><dd><bdi>{request.etransferEmail}</bdi></dd></div>}
   {request.paymentInstructions&&<div><dt>{tr('How to pay')}</dt><dd>{request.paymentInstructions}</dd></div>}
  </dl>
  {!request.paymentInstructions&&!hasTransfer&&<p>{tr('We will send you the payment details shortly.')}</p>}
  {sent?<p className="booking-deposit-reported" role="status">{ar?'أبلغتَ الفريق بإرسال العربون. بانتظار التحقق من الاستلام وتسجيل الدفع.':'You reported the deposit sent. Waiting for the admin to verify receipt and record it.'}</p>:onQuoteAction&&bookingWorkflowState(request).canReportDeposit?<button type="button" className="primary-button booking-deposit-report" disabled={busy} onClick={report}>{busy?(ar?'جارٍ إبلاغ الفريق…':'Notifying the team…'):(ar?'أرسلتُ العربون':'I sent the deposit')}</button>:null}
  {error&&<p role="alert">{error}</p>}
  <footer>{tr('Your date is confirmed once we record your deposit.')}</footer>
 </section>;
}

