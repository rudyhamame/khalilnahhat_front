import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Tag} from 'lucide-react';
import {useTree} from '../lib/tree';
import {sortQuoteLines,quoteLineName} from '../lib/quoteAtoms';
import {withRentalPrice,quoteTotals} from '../lib/quoteTotals.mjs';
import {apiRequest} from '../lib/api';
import './bookingNegotiation.css';
export function OfferReview({request,onAdopt,onEdit,onDelete,busy=false,ar=false}) {
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const offer=request.negotiation;
 if(!offer)return null;
 const original=new Map((offer.quotedItems||request.items).map(item=>[item.serviceId,item]));
 const proposed=new Map(offer.items.map(item=>[item.serviceId,item]));
 const rows=[...new Set([...original.keys(),...proposed.keys()])].map(id=>({id,before:original.get(id),after:proposed.get(id)}));
 const total=items=>items.reduce((sum,item)=>sum+Math.round(Number(item.unitPrice||0)*100)*Number(item.quantity||0),0)/100;
 const quotedTotal=total([...original.values()]),offeredTotal=total(offer.items),delta=Math.round((offeredTotal-quotedTotal)*100)/100;
 const diff=(before,after)=>{if(!before||!after||before.unitPrice==null)return null;const change=Math.round((after.unitPrice-before.unitPrice)*100)/100;return change;};
 return <section className="booking-offer-review">
  <header className="bor-head"><div><h4>{tr('Client’s offer')}</h4><span className="bor-rev">{tr('Revision')} {offer.revision}</span></div><span className={`bor-state${offer.resolvedAt?' is-done':''}`}>{offer.resolvedAt?(offer.withdrawn?tr('Withdrawn'):tr('Reviewed')):tr('Awaiting review')}</span></header>
  {offer.message&&<blockquote className="booking-offer-message">{offer.message}</blockquote>}
  <div className="bor-table" role="table">
   <div className="bor-row bor-cols" role="row"><span>{tr('Item')}</span><span>{tr('Quantity')}</span><span>{tr('Quoted')}</span><span>{tr('Client offer')}</span><span>{tr('Difference')}</span></div>
   {rows.map(({id,before,after})=>{const change=diff(before,after);return <div className={`bor-row${after?'':' is-removed'}`} role="row" key={id}>
    <strong>{after?.name||before?.name}{!before&&<em>{tr('Added by client')}</em>}{!after&&<em>{tr('Removed by client')}</em>}</strong>
    <span data-label={tr('Quantity')}>{(after||before).quantity}</span>
    <span data-label={tr('Quoted')}>{before?(before.unitPrice==null?tr('Not priced'):money(before.unitPrice)):'—'}</span>
    <span data-label={tr('Client offer')}>{after?money(after.unitPrice):'—'}</span>
    <span data-label={tr('Difference')} className={change==null||change===0?'':change<0?'is-lower':'is-higher'}>{change==null?'—':change===0?'=':`${change>0?'+':'−'}${money(Math.abs(change))}`}</span>
   </div>;})}
  </div>
  <footer className="bor-foot"><div><small>{tr('Quoted subtotal')}</small><strong>{money(quotedTotal)}</strong></div><div><small>{tr('Proposed subtotal')}</small><strong>{money(offeredTotal)}</strong></div><div><small>{tr('Difference')}</small><strong className={delta<0?'is-lower':delta>0?'is-higher':''}>{delta===0?'=':`${delta>0?'+':'−'}${money(Math.abs(delta))}`}</strong></div></footer>
  <p className="bor-note">{tr('Before tax and discounts')}</p>
  {(onEdit||onDelete)&&!offer.resolvedAt&&<div className="bor-actions">{onEdit&&<button type="button" className="bor-edit" disabled={busy} onClick={onEdit}>{tr('Edit offer')}</button>}{onDelete&&<button type="button" className="bor-delete" disabled={busy} onClick={onDelete}>{tr('Delete offer')}</button>}</div>}
  {onAdopt&&!offer.resolvedAt&&<button type="button" className="bor-adopt" onClick={()=>onAdopt(offer)}>{tr("Use client’s selection and prices in quote editor")}</button>}
  <OfferHistory ar={ar} request={request}/>
 </section>;
}
function OfferHistory({request,ar=false}) {
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const history=request.negotiationHistory||[];
 if(history.length<2)return null;
 return <section className="booking-offer-history"><h4>{tr('Previous client offers')} ({history.length-1})</h4>{history.slice(0,-1).slice().reverse().map(offer=><section key={offer.revision}><h5>{tr('Offer')} {offer.revision} · {new Date(offer.submittedAt).toLocaleString(bookingLocale(ar))}</h5>{offer.message&&<p>{offer.message}</p>}{offer.items.map(item=><p key={item.serviceId}>{item.name} · {item.quantity} × {money(item.unitPrice)}</p>)}</section>)}</section>;
}
// The negotiation form opens as a centered popup over the page.
function Popup({title,onClose,closeLabel,children}){
 const ref=useRef(null);
 useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} className="booking-negotiation-popup" aria-label={title} onClose={onClose} onClick={event=>{if(event.target===ref.current)ref.current.close();}}>
  <header><h4>{title}</h4><button type="button" className="bnp-close" aria-label={closeLabel} onClick={()=>ref.current?.close()}>✕</button></header>
  {children}
 </dialog>;
}

export default function BookingNegotiation({request,token,onQuoteAction,ar=false}) {
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const {catalog,equipment}=useTree();
 const [open,setOpen]=useState(false),[slot,setSlot]=useState(null),[rows,setRows]=useState([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const offer=request.negotiation&&!request.negotiation.resolvedAt?request.negotiation:null;setRows((offer?.items||request.items).map(item=>({...item,included:true,unitPrice:item.unitPrice??''})));setMessage(offer?.message||'');},[request.id,request.quoteRevision,request.negotiationRevision,request.negotiation,request.items]);
 // The Negotiate button lives in the quote header (see DashboardPage); this component only draws it there and owns the offer form.
 useEffect(()=>{setSlot(document.getElementById(`quote-head-actions-${request.id}`));},[request.id,request.quoteRevision]);
 const included=rows.filter(row=>row.included),prices=withRentalPrice(included,Object.fromEntries(rows.map(row=>[row.serviceId,row.unitPrice===''?0:row.unitPrice]))),lines=sortQuoteLines(rows,catalog,equipment),hasRental=rows.some(row=>row.serviceId==='svc-rental');
 const change=(id,patch)=>setRows(current=>current.map(row=>row.serviceId===id?{...row,...patch}:row));
 const submit=async event=>{event.preventDefault();const offered=withRentalPrice(rows.filter(row=>row.included),Object.fromEntries(rows.map(row=>[row.serviceId,row.unitPrice])));const items=rows.filter(row=>row.included).map(row=>({serviceId:row.serviceId,quantity:Number(row.quantity),unitPrice:Number(offered[row.serviceId])}));if(!items.length||rows.some(row=>row.included&&row.serviceId!=='svc-rental'&&(row.unitPrice===''||!Number.isFinite(Number(row.unitPrice))))){setError(tr("Keep at least one item and enter an offered price for each selected item."));return;}setBusy(true);setError('');try{await onQuoteAction(request.id,'negotiation',{items,message,quoteRevision:request.quoteRevision||0,negotiationRevision:request.negotiationRevision||0});setOpen(false);}catch(e){setError(e.message);}finally{setBusy(false);}};
  // Delete the client's open offer: the quote waits for their decision again (the same server step as "Go back").
 const removeOffer=async()=>{if(!window.confirm(tr('Delete your offer? The quote waits for your decision again.')))return;setBusy(true);setError('');try{await onQuoteAction(request.id,'client-step-back',{to:'quote',quoteRevision:request.quoteRevision||0});}catch(e){setError(e.message);}finally{setBusy(false);}};
 if(!(request.journey.canNegotiate&&request.journey.showsPrices))return request.negotiation?<OfferReview ar={ar} request={request}/>:null;
 const pending=Boolean(request.negotiation&&!request.negotiation.resolvedAt);
 return <>
  {!pending&&slot?createPortal(<button type="button" className="quote-head-button" aria-expanded={open} onClick={()=>setOpen(value=>!value)}><Tag size={16} aria-hidden="true"/>{tr("Negotiate the price")}</button>,slot):null}
  {open&&<Popup title={tr("Negotiate the price")} closeLabel={tr("Close")} onClose={()=>setOpen(false)}><form onSubmit={submit}><p>{tr("Your offer will be reviewed by our team. It becomes an official quote only after the team publishes it.")}</p><div className="booking-negotiation-head" aria-hidden="true"><span>{tr("Item")}</span><span>{tr("Quantity")}</span><span>{tr("Unit price")} (CAD)</span><span>{tr("Total")}</span></div><div className="booking-negotiation-items">{lines.map(({line:row,code},rowIndex)=>{const isRental=row.serviceId==='svc-rental',nested=hasRental&&!String(row.serviceId).startsWith('svc-'),following=lines[rowIndex+1]?.line,lastNested=nested&&(!following||String(following.serviceId).startsWith('svc-')),price=prices[row.serviceId];return <div className={`booking-negotiation-item${row.included?'':' is-removed'}${isRental?' is-rental':''}${nested?` is-nested${lastNested?' is-last':''}`:''}`} key={row.serviceId}><strong>{code&&<small className="bn-code" dir="ltr">{code}</small>}<span>{quoteLineName(row,catalog)}</span>{isRental&&<small className="bn-hint">{tr('The sum of the equipment below')}</small>}</strong><span className="bn-qty">{row.quantity}</span>{isRental?<span className="bn-auto">{tr('Sum of equipment')}</span>:<label><span className="bn-sr">{tr("Your unit price (CAD)")}</span><input aria-label={`${tr('Your unit price (CAD)')}: ${quoteLineName(row,catalog)}`} disabled={!row.included} type="number" required={row.included} min="0" max="1000000" step="0.01" value={row.unitPrice} onChange={e=>change(row.serviceId,{unitPrice:e.target.value})}/></label>}<span>{money(Number(price||0)*Number(row.quantity))}</span></div>;})}</div><p><strong>{tr('Offered subtotal')}: {money(quoteTotals({items:included.map(row=>({serviceId:row.serviceId,quantity:row.quantity,unitPrice:prices[row.serviceId]}))}).subtotal)}</strong> · {tr('Before tax and discounts')}</p><label>{tr("Message to the team")}<textarea maxLength={2000} rows={3} value={message} onChange={e=>setMessage(e.target.value)} placeholder={tr("Tell us about your proposed prices")}/></label><button type="submit" className="primary-button" disabled={busy}>{busy?tr("Sending offer…"):tr("Send offer for review")}</button></form></Popup>}
  {error&&<p role="alert">{error}</p>}
  {request.negotiation&&<section className="booking-negotiation">{pending&&<h4>{tr("Your offer is with the team")}</h4>}<OfferReview ar={ar} request={request} busy={busy} onEdit={()=>setOpen(true)} onDelete={removeOffer}/></section>}
 </>;
}
