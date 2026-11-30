import {quoteTotals} from './quoteTotals.mjs';
export function bookingPayments(request){
 const entries=(request.payments||[]).filter(entry=>!entry.voided);
 const receivedCents=Array.isArray(request.payments)?entries.reduce((sum,entry)=>sum+(Number(entry.amountCents)||0),0):Number(request.depositPaidCents)||0;
 const totalCents=Math.round((request.total!=null&&Number.isFinite(Number(request.total))?Number(request.total):quoteTotals(request).total)*100);
 const depositCents=Math.round((Number(request.deposit)||0)*100);
 return {entries,total:totalCents/100,received:receivedCents/100,balance:Math.max(0,totalCents-receivedCents)/100,depositDue:Math.max(0,depositCents-receivedCents)/100};
}

export function paymentHistory(request){
 const {entries,total}=bookingPayments(request);let receivedCents=0;
 return entries.map((entry,index)=>({entry,index})).sort((a,b)=>(Date.parse(a.entry.paidAt)||0)-(Date.parse(b.entry.paidAt)||0)||a.index-b.index).map(({entry})=>{receivedCents+=Number(entry.amountCents)||0;return {...entry,balanceAfter:Math.max(0,Math.round(total*100)-receivedCents)/100};});
}
