import {bookingWorkflowState} from '../lib/clientBookingJourney';
import {bookingPayments} from '../lib/bookingPayments';
import {moveBookingTab} from '../lib/bookingTabNavigation';
import {useId,useState} from 'react';
import {Sparkles} from 'lucide-react';
import {sortQuoteLines,quoteLineName} from '../lib/quoteAtoms';
import {withRentalPrice} from '../lib/quoteTotals.mjs';
import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import './bookingQuoteEditor.css';

export default function BookingQuoteEditor({request,draft,totals,catalog=[],equipment=[],ar=false,editable=true,rateFeedback='',voucherStatus=null,onPriceChange,onFieldChange,onNoteChange,onFillRates,onSaveTerms,termsDefaults,onApplyTerms,termsExtra=null,overview=false,tabbed=false}){
 const [tab,setTab]=useState('services'),hide=name=>tabbed&&tab!==name;
 const requiredMark=editable?<span className="bqe-required" aria-hidden="true"> *</span>:null;
 const id=useId(),tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const accepted=Boolean(request.acceptedAt||bookingWorkflowState(request).canRecordDeposit||bookingWorkflowState(request).isBooked);
 const paymentTotals=bookingPayments({...request,total:totals.total});
 const voucherCode=request.voucher?.code||request.order?.additional?.voucherCode?.trim().toUpperCase();
 const lines=sortQuoteLines(draft.items,catalog,equipment);
 const summary=hide('total')?null:(<section className="bqe-summary" hidden={hide('total')} id={`${id}-total-panel`} role={tabbed?'tabpanel':undefined} aria-labelledby={tabbed?`${id}-total-tab`:`${id}-total`}>
    <header><h4 id={`${id}-total`}>{tr('Quote total')}</h4><span>CAD</span></header>
    <output className="bqe-total" aria-live="polite" aria-atomic="true"><bdi>{money(totals.total)}</bdi></output>
    <dl className="bqe-breakdown">
     <div><dt>{tr('Subtotal')}</dt><dd><bdi>{money(totals.subtotal)}</bdi></dd></div>
     <div><dt>{tr('Discount')}{draft.discountType==='percent'?` (${draft.discountValue||0}%)`:''}</dt><dd><bdi>−{money(totals.discount)}</bdi></dd></div>
     <div><dt>{tr('Tax')} ({draft.taxPercent||0}%)</dt><dd><bdi>{money(totals.tax)}</bdi></dd></div>
    </dl>
    <dl className="bqe-balance"><div><dt>{tr('Deposit')}</dt><dd><bdi>{money(totals.deposit)}</bdi></dd></div><div><dt>{ar?'الدفعات المستلمة':'Payments received'}</dt><dd><bdi>{money(paymentTotals.received)}</bdi></dd></div><div><dt>{tr('Remaining balance')}</dt><dd><bdi>{money(paymentTotals.balance)}</bdi></dd></div></dl>
    {paymentTotals.entries.length>0&&paymentTotals.balance===0&&<p className="bqe-paid-status" role="status">{ar?'تم السداد بالكامل. لا توجد دفعات أخرى مستحقة.':'Paid in full. No further payment is due.'}</p>}
   </section>);
 return <div className={`booking-quote-layout${editable?'':' is-readonly'}${overview?' has-overview':''}`} dir={ar?'rtl':'ltr'}>
  {tabbed&&<div className="booking-page-tabs bqe-tabs" role="tablist" aria-label={tr('Quote sections')} onKeyDown={event=>moveBookingTab(event,ar)}>{[['services',tr('Services & pricing')],['total',tr('Total')],['terms',tr('Terms')]].map(([key,label])=><button key={key} type="button" role="tab" id={`${id}-${key}-tab`} aria-selected={tab===key} aria-controls={`${id}-${key}-panel`} tabIndex={tab===key?0:-1} onClick={()=>setTab(key)}>{label}</button>)}</div>}
  {overview&&summary}
  {!hide('services')&&<section className="bqe-editor" hidden={hide('services')} id={`${id}-services-panel`} role={tabbed?'tabpanel':undefined} aria-labelledby={tabbed?`${id}-services-tab`:`${id}-pricing`}>
   <header className="bqe-heading"><div><h4 id={`${id}-pricing`}>{tr('Services & pricing')}</h4><p>{editable?(ar?'راجع الكميات وحدّد سعر كل بند.':'All quote fields are required except Message to customer. Enter 0 where appropriate.'):(ar?'تفاصيل عرض السعر المرسل إليك.':'The details of your published quote.')}</p></div>
    {editable&&!!lines.length&&<button type="button" className="bqe-fill" disabled={!editable} onClick={onFillRates}><Sparkles size={15} aria-hidden="true"/>{ar?'تحميل الأسعار':'Load rates'}</button>}
   </header>
   {rateFeedback&&<p className="bqe-rate-feedback" role="status">{rateFeedback}</p>}
   <fieldset className="bqe-fields" disabled={!editable}>
    <legend className="bqe-sr-only">{tr('Services and pricing')}</legend>
    <div className="bqe-table-wrap"><table className="bqe-table">
     <caption className="bqe-sr-only">{ar?'بنود عرض السعر بالدولار الكندي':'Quote line items in Canadian dollars'}</caption>
     <thead><tr><th scope="col">{ar?'البند':'Item'}</th><th scope="col" className="bqe-quantity">{tr('Quantity')}</th><th scope="col" className="bqe-rate">{tr('Unit price')}{requiredMark}</th><th scope="col" className="bqe-line-total">{tr('Line total')}</th></tr></thead>
     <tbody>{lines.length?lines.map(({line:item,code},rowIndex)=>{
      const inputId=`${id}-${item.serviceId}`,isRental=item.serviceId==='svc-rental',value=(isRental?withRentalPrice(lines.map(row=>row.line),draft.prices):draft.prices)?.[item.serviceId]??'';
      const nested=lines.some(row=>row.line.serviceId==='svc-rental')&&!String(item.serviceId).startsWith('svc-');
      const following=lines[rowIndex+1]?.line,lastNested=nested&&(!following||String(following.serviceId).startsWith('svc-'));
      return <tr key={item.serviceId} className={isRental?'bqe-rental-row':nested?`bqe-nested-row${lastNested?' is-last':''}`:undefined}>
       <th scope="row" className="bqe-item">{code&&<span className="bqe-code" dir="ltr">{code}</span>}<span>{quoteLineName(item,catalog)}{isRental&&<small className="bqe-rental-hint">{tr('The sum of the equipment below')}</small>}</span></th>
       <td className="bqe-quantity" data-label={tr('Quantity')}><bdi>{item.quantity}</bdi></td>
       <td className="bqe-rate" data-label={`${tr('Unit price')}${editable?' *':''}`}>{isRental?<span className="bqe-auto">{tr('Sum of equipment')}</span>:editable?<><label className="bqe-sr-only" htmlFor={inputId}>{tr('Unit price')} · {quoteLineName(item,catalog)} · CAD</label><input id={inputId} type="number" required min="0" step="0.01" inputMode="decimal" value={value} onChange={event=>onPriceChange(item.serviceId,event.target.value)}/></>:<bdi>{money(Number(value||0))}</bdi>}</td>
       <td className="bqe-line-total" data-label={tr('Line total')}><bdi>{money(Number(value||0)*item.quantity)}</bdi></td>
      </tr>;
     }):<tr><td className="bqe-empty" colSpan={4}>{ar?'لا توجد بنود مسعّرة لهذا الطلب.':'No priced items in this request.'}</td></tr>}</tbody>
    </table></div>
    <p className="bqe-currency">{ar?'جميع المبالغ بالدولار الكندي. يُطبّق الخصم قبل الضريبة.':'All amounts in CAD. Discounts are applied before tax.'}</p>
    {editable?(
    <section className="bqe-adjustments" aria-labelledby={`${id}-adjustments`}>
     <h5 id={`${id}-adjustments`}>{ar?'تعديلات السعر':'Price adjustments'}</h5>
     <div className="bqe-adjustment-fields">
      <div className="bqe-discount">
       <div className="bqe-discount-head"><span>{ar?'خصم الحجز':'Booking discount'}{requiredMark}{voucherCode&&<small className="bqe-voucher-code">{voucherCode}</small>}</span>
        <div className="bqe-mini-tabs" role="group" aria-label={ar?'نوع الخصم':'Discount type'}>
         {[['amount',tr('Amount')],['percent',ar?'نسبة':'Percent']].map(([kind,label])=><button key={kind} type="button" aria-pressed={draft.discountType===kind} className={draft.discountType===kind?'is-active':''} onClick={()=>onFieldChange('discountType',kind)}>{label}</button>)}
        </div>
       </div>
       <input type="number" required min="0" max={draft.discountType==='percent'?100:totals.subtotal} step="0.01" inputMode="decimal" placeholder={draft.discountType==='percent'?'0 %':'0.00'} aria-label={draft.discountType==='percent'?tr('Discount (%)'):tr('Discount (CAD)')} value={draft.discountValue} onChange={event=>onFieldChange('discountValue',event.target.value)}/>
       {voucherStatus&&<small className="bqe-voucher-status" role={voucherStatus.error?'alert':'status'}>{voucherStatus.message}</small>}
      </div>
      <label><span>{tr('Tax %')}{requiredMark}</span><input type="number" required min="0" max="30" step="0.01" inputMode="decimal" value={draft.taxPercent} onChange={event=>onFieldChange('taxPercent',event.target.value)}/></label>
      <div className="bqe-discount bqe-deposit">
       <div className="bqe-discount-head"><span>{ar?'العربون':'Deposit'}{requiredMark}</span>
        <div className="bqe-mini-tabs" role="group" aria-label={ar?'نوع العربون':'Deposit type'}>
         {[['amount',tr('Amount')],['percent',ar?'نسبة':'Percent']].map(([kind,label])=><button key={kind} type="button" aria-pressed={draft.depositType===kind} className={draft.depositType===kind?'is-active':''} onClick={()=>onFieldChange('depositType',kind)}>{label}</button>)}
        </div>
       </div>
       {draft.depositType==='percent'
        ?<input type="number" required min="0" max="100" step="0.01" inputMode="decimal" placeholder={ar?'أدخل النسبة':'Enter percentage'} aria-label={tr('Deposit (%)')} value={draft.depositPercent} onChange={event=>onFieldChange('depositPercent',event.target.value)}/>
        :<input type="number" required min="0" step="0.01" inputMode="decimal" placeholder={ar?'أدخل المبلغ':'Enter amount'} aria-label={tr('Deposit (CAD)')} value={draft.depositAmount} onChange={event=>onFieldChange('depositAmount',event.target.value)}/>}
       {draft.depositType==='percent'&&<small className="bqe-deposit-amount">{tr('Deposit')}: <bdi>{money(totals.deposit)}</bdi></small>}
      </div>
     </div>
    </section>
    ):null /* read-only: discount, tax and deposit are already in the total card */}
    {editable?(    <label className="bqe-note"><span>{editable?(ar?'رسالة للعميل':'Message to customer'):(ar?'رسالة من إيكو':'Message from Echo')}<small>{tr('(optional)')}</small></span><textarea rows={3} value={draft.adminNote||''} onChange={event=>onNoteChange(event.target.value)} placeholder={ar?'أضف تفاصيل أو ملاحظات حول هذا العرض':'Add context or notes about this quote'}/></label>):(draft.adminNote?<div className="bqe-note bqe-readonly"><span>{ar?'رسالة من إيكو':'Message from Echo'}</span><p>{draft.adminNote}</p></div>:null)}
   </fieldset>
  </section>}
  {(!tabbed||tab!=='services')&&<aside className="bqe-sidebar" aria-label={ar?'ملخص العرض وشروطه':'Quote summary and terms'}>
   {!overview&&summary}
   {!hide('terms')&&<fieldset className="bqe-fields bqe-terms" hidden={hide('terms')} id={`${id}-terms-panel`} role={tabbed?'tabpanel':undefined} aria-labelledby={tabbed?`${id}-terms-tab`:undefined} disabled={!editable}>
    <legend>{tr('Quote terms')}</legend>
    {editable?(<>
    <div className="bqe-term-fields">
     <label><span>{tr('Valid days')}{requiredMark}</span><input type="number" required min="1" max="60" step="1" inputMode="numeric" value={draft.validDays} onChange={event=>onFieldChange('validDays',event.target.value)}/></label>
    </div>
    <label className="bqe-payment-note"><span>{tr('Payment instructions')}{requiredMark}</span><textarea required rows={3} value={draft.paymentInstructions||''} onChange={event=>onFieldChange('paymentInstructions',event.target.value)} placeholder={ar?'التفاصيل التي يحتاجها العميل للدفع':'Details the customer needs to make a payment'}/></label>
    <fieldset className="bqe-payment-options"><legend>{tr('Payment options')}{requiredMark}</legend>
     {[['etransfer',tr('E-transfer')],['cheque',tr('Cheque')],['bank_transfer',tr('Bank transfer')],['other',tr('Other')]].map(([method,label])=>{const picked=(draft.paymentOptions||[]).includes(method);
      return <label key={method} className={picked?'is-on':''}><input type="checkbox" required={method==='etransfer'&&!(draft.paymentOptions||[]).length} checked={picked} onChange={()=>onFieldChange('paymentOptions',picked?(draft.paymentOptions||[]).filter(item=>item!==method):[...(draft.paymentOptions||[]),method])}/><span>{label}</span></label>;})}
     {(draft.paymentOptions||[]).includes('etransfer')&&<label className="bqe-etransfer-email"><span>{tr('E-transfer: email address that receives the payment')}{requiredMark}</span><input required type="email" inputMode="email" autoComplete="off" placeholder="payments@example.com" value={draft.etransferEmail||''} onChange={event=>onFieldChange('etransferEmail',event.target.value)}/></label>}
    </fieldset>
    </>):(
    <dl className="bqe-facts bqe-readonly">{!accepted&&<div><dt>{tr('Valid for')}</dt><dd>{draft.validDays} {tr('days')}</dd></div>}{draft.paymentInstructions&&<div><dt>{tr('Payment instructions')}</dt><dd>{draft.paymentInstructions}</dd></div>}<div><dt>{tr('Payment options')}</dt><dd>{(draft.paymentOptions||[]).length?<span className="bqe-chips">{(draft.paymentOptions||[]).map(method=><span className="bqe-chip" key={method}>{tr({etransfer:'E-transfer',cheque:'Cheque',bank_transfer:'Bank transfer',other:'Other'}[method]||method)}</span>)}</span>:'—'}</dd></div>{(draft.paymentOptions||[]).includes('etransfer')&&draft.etransferEmail&&<div><dt>{tr('E-transfer: email address that receives the payment')}</dt><dd dir="ltr">{draft.etransferEmail}</dd></div>}</dl>
    )}
    {termsExtra}
    {termsDefaults&&Object.keys(termsDefaults).length>0&&<details className="bqe-default-terms"><summary>{tr('Default terms')}</summary>
     <dl>
      <div><dt>{tr('Valid days')}</dt><dd>{termsDefaults.validDays}</dd></div>
      <div><dt>{tr('Payment instructions')}</dt><dd>{termsDefaults.paymentInstructions||'—'}</dd></div>
      <div><dt>{tr('Payment options')}</dt><dd>{(termsDefaults.paymentOptions||[]).length?termsDefaults.paymentOptions.map(method=>tr({etransfer:'E-transfer',cheque:'Cheque',bank_transfer:'Bank transfer',other:'Other'}[method]||method)).join(', '):'—'}</dd></div>
      {(termsDefaults.paymentOptions||[]).includes('etransfer')&&<div><dt>{tr('E-transfer: email address that receives the payment')}</dt><dd>{termsDefaults.etransferEmail||'—'}</dd></div>}
     </dl>
     {onApplyTerms&&<button type="button" className="secondary-button" disabled={!editable} onClick={onApplyTerms}>{tr('Use these terms for this quote')}</button>}
    </details>}
    {onSaveTerms&&<div className="bqe-save-terms"><button type="button" className="secondary-button" disabled={!editable} onClick={onSaveTerms}>{tr('Save as default terms')}</button><small>{tr('New quotes start from these terms. Quotes already published keep their own.')}</small></div>}
    {!accepted&&request.expiresAt&&<p className="bqe-expiry">{ar?'تنتهي صلاحية العرض الحالي':'Current quote expires'} <time dateTime={request.expiresAt}>{new Date(request.expiresAt).toLocaleString(bookingLocale(ar),{dateStyle:'medium',timeStyle:'short'})}</time></p>}
   </fieldset>}
  </aside>}
 </div>;
}
