// Offer the public voucher once per draft. Clearing it through AI or the form
// must not cause an announcement effect to silently add it again.
export function createVoucherOfferGate(){
 let checked=false;
 return ({ready,token,code,optOut})=>{
  if(!ready||!token||optOut)return false;
  if(code){checked=true;return false;}
  if(checked)return false;
  checked=true;return true;
 };
}

// Only the server-validated voucher snapshot may seed a new quote's discount.
export function quoteDiscountDefaults(request,currentDraft){
 let discountType=request.discountType||'amount',discountValue=request.discountValue??0;
 const voucher=request.voucher;
 if(!request.quotedAt&&Number(discountValue)===0&&voucher?.code){
  if(voucher.kind==='percent'&&Number.isFinite(voucher.percent)&&voucher.percent>0&&voucher.percent<=100){discountType='percent';discountValue=voucher.percent;}
  if(voucher.kind==='amount'&&Number.isSafeInteger(voucher.amountCents)&&voucher.amountCents>0){discountType='amount';discountValue=voucher.amountCents/100;}
 }
 const untouched=currentDraft&&Array.isArray(currentDraft.touched)&&!currentDraft.touched.some(key=>['discountType','discountValue'].includes(key));
 const seed=untouched&&!request.quotedAt&&voucher?.code&&Number(request.discountValue||0)===0;
 return {discountType:seed?discountType:currentDraft?.discountType??discountType,discountValue:seed?discountValue:currentDraft?.discountValue??discountValue};
}
