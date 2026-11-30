export function offerInCurrentCycle(request,offer){
 if(!offer)return false;
 if(!request.modifiedAt)return true;
 return new Date(offer.submittedAt).getTime()>new Date(request.modifiedAt).getTime();
}

// Older saved bookings may still contain the quote that preceded a modification.
// Keep their history, but never use those amounts or offers in the working quote.
export function quoteForCurrentCycle(request){
 if(!request)return request;
 const paid=request.depositSentAt||request.journey?.isBooked||(request.payments||[]).some(payment=>!payment.voided);
 const stale=!paid&&request.modifiedAt&&(!request.quotedAt||new Date(request.quotedAt)<=new Date(request.modifiedAt));
 return {...request,...(stale?{quotedAt:null,items:(request.items||[]).map(item=>({...item,unitPrice:null,defaultUnitPrice:null,lineTotal:0})),
  adminNote:'',discountType:'amount',discountValue:0,deposit:0,depositAmount:0,paymentInstructions:'',paymentOptions:[],etransferEmail:'',validDays:7,taxPercent:13}:{}),
  negotiation:offerInCurrentCycle(request,request.negotiation)?request.negotiation:null};
}
