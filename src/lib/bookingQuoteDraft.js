import {buildQuoteItems} from './bookingQuoteItems.js';
import {quoteForCurrentCycle} from './bookingQuoteCycle.js';
import {quoteDiscountDefaults} from './bookingVoucher.js';
import {quoteTotals,withRentalPrice} from './quoteTotals.mjs';

export function buildQuoteDraft(input,current,defaults,{editable=true}={}){
 const quoteCycleKey=`${input.modifiedAt||''}:${input.quotedAt||''}`;
 if(current?.quoteCycleKey!==quoteCycleKey||current?.quoteRevision!==(input.quoteRevision||0))current=null;
 const request=quoteForCurrentCycle(input),terms=!request.quotedAt&&defaults&&Object.keys(defaults).length?defaults:request;
 const term=(key,fallback)=>current?.defaultsPending&&defaults&&!current?.touched?.includes(key)?fallback:current?.[key]??fallback;
 const items=[...(current?.items||request.items||[])];
 if(editable&&request.order){const known=new Set(items.map(row=>row.serviceId));for(const line of buildQuoteItems({},request.order.services||[],{},'',request.order))if(line.serviceId!=='svc-general'&&!known.has(line.serviceId))items.push({...line,unitPrice:null});}
 return {
  quoteCycleKey,quoteRevision:request.quoteRevision||0,proposalRevision:current?.proposalRevision,
  defaultsPending:editable&&defaults==null,touched:current?.touched||[],items,
  adminNote:current?.adminNote??request.adminNote??'',
  validDays:term('validDays',terms.validDays??7),taxPercent:current?.taxPercent??request.taxPercent??(editable?13:0),
  ...quoteDiscountDefaults(request,current),
  depositAmount:current?.depositAmount??(request.quotedAt||!editable?(request.deposit??request.depositAmount??0):''),
  depositType:current?.depositType??'amount',depositPercent:current?.depositPercent??'',
  paymentInstructions:term('paymentInstructions',terms.paymentInstructions??''),paymentOptions:term('paymentOptions',terms.paymentOptions??[]),etransferEmail:term('etransferEmail',terms.etransferEmail??''),
  prices:Object.fromEntries(items.map(item=>[item.serviceId,current?.prices?.[item.serviceId]??item.unitPrice??(editable?item.defaultUnitPrice??'':0)])),
 };
}
export function patchQuoteDraft(request,current,patch,defaults){
 const base=buildQuoteDraft(request,current,defaults),change=typeof patch==='function'?patch(base):patch;
 return {...base,...change,touched:[...new Set([...base.touched,...Object.keys(change)])]};
}
export function quoteDraftTotals(draft){
 const prices=withRentalPrice(draft.items,draft.prices);
 return quoteTotals({...draft,items:draft.items.map(item=>({...item,unitPrice:Number(prices[item.serviceId]||0)}))});
}
