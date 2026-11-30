import {bookingText,bookingLocale,bookingMoney} from '../lib/bookingUiText';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Tag} from 'lucide-react';
import {offerInCurrentCycle} from '../lib/bookingQuoteCycle';
import {useTree} from '../lib/tree';
import {sortQuoteLines,quoteLineName} from '../lib/quoteAtoms';
import {withRentalPrice,quoteTotals} from '../lib/quoteTotals.mjs';
import {apiRequest} from '../lib/api';
import './bookingNegotiation.css';
export function OfferReview({request,onAdopt,onRefuse,onModify,onEdit,onDelete,busy=false,ar=false,team=null,latest=true}) {
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const offer=request.negotiation;
 const {catalog,equipment}=useTree();
 if(!offer)return null;
 const quotedItems=offer.quotedItems||request.items;
 const original=new Map(quotedItems.map(item=>[item.serviceId,item]));
 const proposed=new Map(offer.items.map(item=>[item.serviceId,item]));
 // Equipment Rental is the sum of its equipment, on both sides; the lines are listed in data atom order with the equipment nested under it.
 const priced=items=>{const prices=withRentalPrice(items,Object.fromEntries(items.map(item=>[item.serviceId,item.unitPrice])));return new Map(items.map(item=>[item.serviceId,{...item,unitPrice:item.serviceId==='svc-rental'?prices['svc-rental']:item.unitPrice}]));};
 const before=priced(quotedItems),after=priced(offer.items);
 const ids=[...new Set([...original.keys(),...proposed.keys()])];
 const lines=sortQuoteLines(ids.map(id=>({...(proposed.get(id)||original.get(id))})),catalog,equipment);
 const rows=lines.map(({line,code})=>({id:line.serviceId,line,code,before:before.get(line.serviceId),after:after.get(line.serviceId)}));
 const hasRental=rows.some(row=>row.id==='svc-rental');
 // The team's reply price for each item: a column of the same table (typed by the admin, shown to the client once saved).
 const saved=offer.teamPrices||null;
 // When the team answered with a revised quote, the Admin reply column shows the revised quote's price for each item.
 const revised=Boolean(latest&&offer.resolvedAt&&!offer.refused&&request.quotedAt&&new Date(request.quotedAt)>=new Date(offer.resolvedAt)&&request.items?.length);
 const revisedPrices=revised?withRentalPrice(request.items,Object.fromEntries(request.items.map(item=>[item.serviceId,item.unitPrice]))):null;
 const showTeam=Boolean(team?.editable||saved||revised);
 // Modify offer is active once at least one reply price differs from the client's offer.
 const replyItems=offer.items.filter(item=>item.serviceId!=='svc-rental'&&team?.draft?.[item.serviceId]!==undefined&&team.draft[item.serviceId]!=='').map(item=>({serviceId:item.serviceId,unitPrice:Number(team.draft[item.serviceId])}));
 const differs=Boolean(team?.editable)&&replyItems.some(row=>Math.round(row.unitPrice*100)!==Math.round(Number(offer.items.find(item=>item.serviceId===row.serviceId)?.unitPrice||0)*100));
 const teamValue=id=>team?.editable?team.draft?.[id]:saved?.[id]??revisedPrices?.[id];
 const teamSum=withRentalPrice(offer.items,Object.fromEntries(offer.items.map(item=>[item.serviceId,(teamValue(item.serviceId)===undefined||teamValue(item.serviceId)==='')?item.unitPrice:teamValue(item.serviceId)])));
 const quotedTotal=quoteTotals({items:quotedItems}).subtotal,offeredTotal=quoteTotals({items:offer.items}).subtotal,delta=Math.round((offeredTotal-quotedTotal)*100)/100;
 const diff=(before,after)=>{if(!before||!after||before.unitPrice==null)return null;const change=Math.round((after.unitPrice-before.unitPrice)*100)/100;return change;};
 return <section className="booking-offer-review">
  <header className="bor-head"><div><span className="bor-rev">{tr('Revision')} #{offer.revision}</span></div><span className={`bor-state${offer.resolvedAt?' is-done':''}`}>{offer.resolvedAt?(offer.refused?tr('Refused'):offer.withdrawn?tr('Withdrawn'):tr('Reviewed')):tr('Awaiting review')}</span></header>
  {offer.message&&<blockquote className="booking-offer-message">{offer.message}</blockquote>}
  {offer.reply?.message&&<blockquote className="booking-offer-reply"><b>{tr('Team reply')}</b>{offer.reply.message}{offer.reply.at&&<small>{new Date(offer.reply.at).toLocaleString(bookingLocale(ar))}</small>}</blockquote>}
  <div className="bor-table" role="table">
   <div className={`bor-row bor-cols${showTeam?' has-team':''}`} role="row"><span>{tr('Item')}</span><span>{tr('Quantity')}</span><span>{tr('Quoted')}</span><span>{tr('Client offer')}</span><span>{tr('Difference')}</span>{showTeam&&<span>{tr('Admin reply')}</span>}</div>
   {rows.map(({id,line,code,before,after},rowIndex)=>{const change=diff(before,after),isRental=id==='svc-rental',nested=hasRental&&!String(id).startsWith('svc-'),following=rows[rowIndex+1]?.line,lastNested=nested&&(!following||String(following.serviceId).startsWith('svc-'));return <div className={`bor-row${showTeam?' has-team':''}${after?'':' is-removed'}${isRental?' is-rental':''}${nested?` is-nested${lastNested?' is-last':''}`:''}`} role="row" key={id}>
    <strong>{code&&<small className="bn-code" dir="ltr">{code}</small>}<span>{quoteLineName(line,catalog)}</span>{isRental&&<small className="bn-hint">{tr('The sum of the equipment below')}</small>}{!before&&<em>{tr('Added by client')}</em>}{!after&&<em>{tr('Removed by client')}</em>}</strong>
    <span data-label={tr('Quantity')}>{(after||before).quantity}</span>
    <span data-label={tr('Quoted')}>{before?(before.unitPrice==null?tr('Not priced'):money(before.unitPrice)):'—'}</span>
    <span data-label={tr('Client offer')}>{after?money(after.unitPrice):'—'}</span>
    <span data-label={tr('Difference')} className={change==null||change===0?'':change<0?'is-lower':'is-higher'}>{change==null?'—':change===0?'=':`${change>0?'+':'−'}${money(Math.abs(change))}`}</span>{showTeam&&<span data-label={tr('Admin reply')} className="bor-team">{isRental?(teamSum['svc-rental']!=null&&(team?.editable||saved||revised)?money(revised&&!team?.editable&&!saved?revisedPrices['svc-rental']:teamSum['svc-rental']):'—'):team?.editable?<label className="bor-money"><span aria-hidden="true">$</span><input type="number" min="0" max="1000000" step="0.01" inputMode="decimal" aria-label={`${tr('Admin reply')}: ${quoteLineName(line,catalog)}`} placeholder={after?String(after.unitPrice??''):''} value={team.draft?.[id]??''} onChange={event=>team.setDraft(current=>({...current,[id]:event.target.value}))}/></label>:(teamValue(id)!==undefined&&teamValue(id)!==null?money(teamValue(id)):'—')}</span>}
   </div>;})}
  </div>
  <footer className="bor-foot"><div><small>{tr('Quoted subtotal')}</small><strong>{money(quotedTotal)}</strong></div><div><small>{tr('Proposed subtotal')}</small><strong>{money(offeredTotal)}</strong></div><div><small>{tr('Difference')}</small><strong className={delta<0?'is-lower':delta>0?'is-higher':''}>{delta===0?'=':`${delta>0?'+':'−'}${money(Math.abs(delta))}`}</strong></div></footer>
  <p className="bor-note">{tr('Before tax and discounts')}</p>
  {(onEdit||onDelete)&&!offer.resolvedAt&&<div className="bor-actions">{onEdit&&<button type="button" className="bor-edit" disabled={busy} onClick={onEdit}>{tr('Edit offer')}</button>}{onDelete&&<button type="button" className="bor-delete" disabled={busy} onClick={onDelete}>{tr('Delete offer')}</button>}</div>}
  {(onAdopt||onRefuse)&&!offer.resolvedAt&&<div className="bor-decision">{onAdopt&&<button type="button" className="bor-adopt" disabled={busy} onClick={()=>onAdopt(offer)}>{tr("Accept offer")}</button>}{onModify&&<button type="button" className="bor-modify" disabled={busy||!differs} onClick={()=>onModify(replyItems)}>{tr('Modify offer')}</button>}{onRefuse&&<button type="button" className="bor-refuse" disabled={busy} onClick={onRefuse}>{tr('Refuse offer')}</button>}</div>}
 </section>;
}
function OfferHistory({request,ar=false}) {
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const history=(request.negotiationHistory||[]).filter(offer=>offerInCurrentCycle(request,offer));
 if(history.length<2)return null;
 return <section className="booking-offer-history"><h4>{tr('Previous client offers')} ({history.length-1})</h4>{history.slice(0,-1).slice().reverse().map(offer=><section key={offer.revision}><h5>{tr('Offer')} {offer.revision} · {new Date(offer.submittedAt).toLocaleString(bookingLocale(ar))}</h5>{offer.message&&<p>{offer.message}</p>}{offer.items.map(item=><p key={item.serviceId}>{item.name} · {item.quantity} × {money(item.unitPrice)}</p>)}</section>)}</section>;
}
// The negotiation form opens as a centered popup over the page.
function Popup({title,onClose,closeLabel,children}){
 const ref=useRef(null);
 useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} className="booking-negotiation-popup" aria-label={title} onClose={onClose} onClick={event=>{if(event.target===ref.current)ref.current.close();}} onKeyDown={event=>{event.stopPropagation(); /* Backspace outside a field must not act as the browser's Back (it left the page and closed the popup) */ if(event.key==='Backspace'&&!event.target.matches?.('input,textarea,[contenteditable]'))event.preventDefault();}}>
  <header><h4>{title}</h4><button type="button" className="bnp-close" aria-label={closeLabel} onClick={()=>ref.current?.close()}>✕</button></header>
  {children}
 </dialog>;
}

// The offer revisions as tabs: Revision 1 - Revision 2 - ... Each tab builds the table from its own revision; the newest opens first and older ones are read-only.
export function OfferRevisionTabs({request,ar=false,...latestProps}) {
 const tr=text=>bookingText(text,ar);
 const history=[...(request.negotiationHistory?.length?request.negotiationHistory:[request.negotiation])].filter(offer=>offerInCurrentCycle(request,offer)).sort((a,b)=>a.revision-b.revision);
 const newest=history.at(-1)?.revision;
 const [picked,setPicked]=useState(newest);
 useEffect(()=>{setPicked(newest);},[newest]);
 if(!history.length||!offerInCurrentCycle(request,request.negotiation))return null;
 const offer=picked===newest?request.negotiation:history.find(item=>item.revision===picked)||request.negotiation;
 const isNewest=offer.revision===newest;
 const state=item=>item.refused?tr('Refused'):item.resolvedAt?(item.withdrawn?tr('Withdrawn'):tr('Answered')):tr('Awaiting review');
 return <div className="bor-revisions">
  <div className="bor-tabs" role="tablist" aria-label={tr('Offer revisions')}>{history.map(item=><button key={item.revision} type="button" role="tab" id={`bor-tab-${item.revision}`} aria-selected={item.revision===offer.revision} aria-controls="bor-panel" className={`bor-tab${item.revision===offer.revision?' is-active':''}${item.resolvedAt?'':' is-open'}`} onClick={()=>setPicked(item.revision)}><b>{tr('Revision')} #{item.revision}</b><small>{state(item)}</small></button>)}</div>
  <div id="bor-panel" role="tabpanel" aria-labelledby={`bor-tab-${offer.revision}`}><OfferReview key={offer.revision} ar={ar} request={{...request,negotiation:offer}} latest={isNewest} {...(isNewest?latestProps:{})}/></div>
 </div>;
}
// The admin dashboard: the client's offer opens from a button, in a popup, not inline in the quote column.
export function OfferReviewButton({request,onAdopt,onRefuse,onEditOffer,onModify,ar=false}) {
 const [draftPrices,setDraftPrices]=useState({});
 const tr=text=>bookingText(text,ar),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 // Polling replaces object references even when the saved offer is unchanged.
 const replySource=JSON.stringify({id:request.id,revision:request.negotiation?.revision,prices:request.negotiation?.teamPrices||{}});
 useEffect(()=>{setDraftPrices(JSON.parse(replySource).prices);},[replySource]);
 if(!offerInCurrentCycle(request,request.negotiation))return null;
 const pending=!request.negotiation.resolvedAt;
 const offerItems=request.negotiation.items||[];
 // The reply prices stay in this form until Accept, Modify or Refuse is pressed: nothing is sent or saved on its own.
 const editPrices=withRentalPrice(offerItems,Object.fromEntries(offerItems.map(item=>[item.serviceId,draftPrices[item.serviceId]===''?0:draftPrices[item.serviceId]])));
 const modify=async items=>{if(busy||!window.confirm(tr('Modify this offer? Your reply prices become the quote and the client is notified.')))return;setBusy(true);setError('');try{await onModify(items);setOpen(false);}catch(failure){setError(failure.message||tr('Action failed.'));}finally{setBusy(false);}};
 const refuse=async()=>{if(busy||!window.confirm(tr('Refuse this offer? The published quote stays as it is and the client can send a new offer.')))return;setBusy(true);setError('');try{await onRefuse('');setOpen(false);}catch(failure){setError(failure.message||tr('Action failed.'));}finally{setBusy(false);}};
 return <>
  <button type="button" className={`bor-open${pending?' is-pending':''}`} onClick={()=>setOpen(true)}><Tag size={16} aria-hidden="true"/><span className="bor-open-text"><b>{pending?tr('Client’s offer'):tr('Previous offer')}</b><small>{tr('Revision')} #{request.negotiation.revision}{pending?` · ${tr('Awaiting review')}`:''}{request.negotiation.reply?` · ${tr('Replied')}`:''}</small></span><span className="bor-open-go" aria-hidden="true">›</span></button>
  {open&&<Popup title={tr('Client’s offer')} closeLabel={tr('Close')} onClose={()=>setOpen(false)}><OfferRevisionTabs ar={ar} request={request} onRefuse={pending&&onRefuse?refuse:undefined} onModify={pending&&onModify?modify:undefined} busy={busy} team={pending&&onEditOffer?{editable:true,draft:draftPrices,setDraft:setDraftPrices}:null} onAdopt={onAdopt&&(async offer=>{if(!window.confirm(tr('Accept this offer? Its prices become the quote and the client is notified.')))return;setBusy(true);setError('');try{await onAdopt(offer);setOpen(false);}catch(failure){setError(failure.message||tr('Action failed.'));}finally{setBusy(false);}})}/>
   {error&&<p role="alert">{error}</p>}
  </Popup>}
 </>;
}
export default function BookingNegotiation({request,token,onQuoteAction,ar=false}) {
 request={...request,negotiation:offerInCurrentCycle(request,request.negotiation)?request.negotiation:null};
 const tr=text=>bookingText(text,ar),money=value=>bookingMoney(value,ar);
 const {catalog,equipment}=useTree();
 const [open,setOpen]=useState(false),[reviewOpen,setReviewOpen]=useState(false),[slot,setSlot]=useState(null),[rows,setRows]=useState([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 // Keep local prices and the message across identical background refreshes.
 // A different booking or a changed saved quote/offer starts a fresh draft.
 const offer=request.negotiation&&!request.negotiation.resolvedAt?request.negotiation:null;
 const draftSource=JSON.stringify({id:request.id,quoteRevision:request.quoteRevision,negotiationRevision:request.negotiationRevision,items:offer?.items||request.items,message:offer?.message||''});
 useEffect(()=>{const saved=JSON.parse(draftSource);setRows(saved.items.map(item=>({...item,included:true,unitPrice:item.unitPrice??''})));setMessage(saved.message);},[draftSource]);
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
  {slot?createPortal(<>
   {request.negotiation&&<button type="button" className="quote-head-button" aria-expanded={reviewOpen} onClick={()=>setReviewOpen(true)}><Tag size={16} aria-hidden="true"/>{tr("Your offer")}</button>}
   {/* Without an offer yet, the header button opens the offer form. Later offers are made from inside "Your offer" (New revision). */}
   {!request.negotiation&&<button type="button" className="quote-head-button" aria-expanded={open} onClick={()=>setOpen(value=>!value)}><Tag size={16} aria-hidden="true"/>{tr("Negotiate the price")}</button>}
  </>,slot):null}
  {open&&<Popup title={tr("Negotiate the price")} closeLabel={tr("Close")} onClose={()=>setOpen(false)}><form onSubmit={submit}><p>{tr("Your offer will be reviewed by our team. It becomes an official quote only after the team publishes it.")}</p><div className="booking-negotiation-head" aria-hidden="true"><span>{tr("Item")}</span><span>{tr("Quantity")}</span><span>{tr("Unit price")} (CAD)</span><span>{tr("Total")}</span></div><div className="booking-negotiation-items">{lines.map(({line:row,code},rowIndex)=>{const isRental=row.serviceId==='svc-rental',nested=hasRental&&!String(row.serviceId).startsWith('svc-'),following=lines[rowIndex+1]?.line,lastNested=nested&&(!following||String(following.serviceId).startsWith('svc-')),price=prices[row.serviceId];return <div className={`booking-negotiation-item${row.included?'':' is-removed'}${isRental?' is-rental':''}${nested?` is-nested${lastNested?' is-last':''}`:''}`} key={row.serviceId}><strong>{code&&<small className="bn-code" dir="ltr">{code}</small>}<span>{quoteLineName(row,catalog)}</span>{isRental&&<small className="bn-hint">{tr('The sum of the equipment below')}</small>}</strong><span className="bn-qty">{row.quantity}</span>{isRental?<span className="bn-auto">{tr('Sum of equipment')}</span>:<label><span className="bn-sr">{tr("Your unit price (CAD)")}</span><input aria-label={`${tr('Your unit price (CAD)')}: ${quoteLineName(row,catalog)}`} disabled={!row.included} type="number" required={row.included} min="0" max="1000000" step="0.01" value={row.unitPrice} onChange={e=>change(row.serviceId,{unitPrice:e.target.value})}/></label>}<span>{money(Number(price||0)*Number(row.quantity))}</span></div>;})}</div><p><strong>{tr('Offered subtotal')}: {money(quoteTotals({items:included.map(row=>({serviceId:row.serviceId,quantity:row.quantity,unitPrice:prices[row.serviceId]}))}).subtotal)}</strong> · {tr('Before tax and discounts')}</p><label>{tr("Message to the team")}<textarea maxLength={2000} rows={3} value={message} onChange={e=>setMessage(e.target.value)} placeholder={tr("Tell us about your proposed prices")}/></label><button type="submit" className="primary-button" disabled={busy}>{busy?tr("Sending offer…"):tr("Send offer for review")}</button></form></Popup>}
  {error&&<p role="alert">{error}</p>}
  {reviewOpen&&request.negotiation&&<Popup title={pending?tr("Your offer is with the team"):tr("Your offer")} closeLabel={tr("Close")} onClose={()=>setReviewOpen(false)}><OfferRevisionTabs ar={ar} request={request} busy={busy} onEdit={()=>{setReviewOpen(false);setOpen(true);}} onDelete={async()=>{await removeOffer();setReviewOpen(false);}}/>{!pending&&<div className="bor-revision"><button type="button" className="primary-button" onClick={()=>{setReviewOpen(false);setOpen(true);}}>{tr("New revision")}</button><small>{tr("Send a new offer. It becomes the next revision.")}</small></div>}</Popup>}
 </>;
}
