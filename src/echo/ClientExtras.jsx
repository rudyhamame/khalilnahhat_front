import {bookingPayments,paymentHistory} from '../lib/bookingPayments';
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import { useState } from 'react';
import { apiBaseUrl } from '../lib/api';


export function PaymentsBlock({ request, token, ar=false,showSummary=true,showInstructions=true }) {
  const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
  const {received:paid,balance,entries}=bookingPayments(request);
  const [receiptError,setReceiptError]=useState('');
  const receipt = async (paymentId) => {
    setReceiptError('');try{
    const r = await fetch(`${apiBaseUrl}/service-requests/${encodeURIComponent(request.id)}/receipt/${encodeURIComponent(paymentId)}`, { headers: { Authorization: `Bearer ${token}` } });
    if(!r.ok)throw new Error(tr('Could not download receipt.'));
    const url=URL.createObjectURL(await r.blob());window.open(url, '_blank', 'noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(error){setReceiptError(error.message||tr('Could not download receipt.'));}
  };
  return (
    <div className="dashboard-quote-actions">
      {showSummary&&<p>{`${ar?'المدفوع':'Paid'}: ${money(paid)} · ${tr('Remaining balance')}: ${money(balance)}`}</p>}
      {showInstructions && balance > 0 && request.paymentOptions?.length ? <p>{`${tr('Payment options')}: ${request.paymentOptions.map(method=>tr(({etransfer:'E-transfer',cheque:'Cheque',bank_transfer:'Bank transfer',other:'Other'})[method]||method)).join(', ')}`}</p> : null}
      {showInstructions && balance > 0 && request.paymentOptions?.includes('etransfer') && request.etransferEmail ? <p>{`${tr('Send the e-transfer to')}: ${request.etransferEmail}`}</p> : null}
      {showInstructions && balance > 0 && request.paymentInstructions ? <p>{`${tr('How to pay')}: ${request.paymentInstructions}`}</p> : null}
      {entries.length ? (
        <ul>
          {paymentHistory(request).map(p=><li key={p.id} className="booking-payment-entry">
           <header><strong>{tr(({deposit:'Deposit',balance:'Balance payment',refund:'Refund'})[p.kind]||p.kind)}</strong><bdi>{money(p.amountCents/100)}</bdi></header>
           <dl>
            <div><dt>{ar?'تاريخ الدفع (تورونتو)':'Payment date (Toronto)'}</dt><dd>{p.paidAt?new Intl.DateTimeFormat(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'}).format(new Date(p.paidAt)):'—'}</dd></div>
            <div><dt>{ar?'طريقة الدفع':'Payment method'}</dt><dd>{tr(({etransfer:'E-transfer',cheque:'Cheque',bank_transfer:'Bank transfer',other:'Other'})[p.method]||p.method)}</dd></div>
            <div><dt>{ar?'مرجع المعاملة':'Transaction reference'}</dt><dd dir="auto">{p.reference||(ar?'غير مُدخل':'Not provided')}</dd></div>
            <div><dt>{ar?'رقم الإيصال':'Receipt ID'}</dt><dd dir="ltr">{p.id}</dd></div>
            <div><dt>{ar?'الرصيد بعد هذه الدفعة':'Balance after this entry'}</dt><dd><bdi>{money(p.balanceAfter)}</bdi></dd></div>
           </dl>
           <button type="button" className="echo-link" onClick={()=>receipt(p.id)}>{p.kind==='refund'?(ar?'إيصال الاسترداد':'Refund receipt'):tr('Receipt')}</button>
          </li>)}
        </ul>
      ) : <p>{ar?'لا توجد دفعات مسجّلة حتى الآن.':'No payments recorded yet.'}</p>}
      {receiptError&&<p role="alert">{receiptError}</p>}
    </div>
  );
}

const FIELDS = [
  ['brideName', 'Bride name'], ['groomName', 'Groom name'], ['timeline', 'Wedding timeline'], ['partyEntrances', 'Bridal party entrances'],
  ['entranceSongs', 'Entrance songs'], ['firstDance', 'First dance'], ['parentDances', 'Parent dances'], ['dinnerMusic', 'Dinner music'],
  ['cakeCutting', 'Cake cutting'], ['announcements', 'Special announcements'], ['mustPlay', 'Must-play songs'], ['doNotPlay', 'Do-not-play songs'],
  ['musicLinks', 'Music links (YouTube, Spotify, Drive…)'], ['specialRequests', 'Special requests'],
];

export function PlanningForm({ request, onQuoteAction, ar=false }) {
  const tr=text=>bookingText(text,ar);
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, request.planning?.[k] || ''])));
  const [state, setState] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setState('Saving…');
    try {
      await onQuoteAction(request.id, 'planning', f, 'PUT');
      setState('Saved.');
    } catch (err) {
      setState(err.message || 'Could not save.');
    }
  };
  return (
    <form className="echo-form" onSubmit={save}>
      <h4>{tr('Event planning')}</h4>
      <fieldset>
        {FIELDS.map(([k, label]) => (
          <label key={k}>{tr(label)}<textarea rows="2" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
        ))}
      </fieldset>
      <button className="primary-button">{tr('SAVE PLANNING DETAILS')}</button> <span role="status">{tr(state)}</span>
    </form>
  );
}
