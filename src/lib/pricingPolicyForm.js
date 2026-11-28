const toCents=text=>Math.round(Number(text||0)*100);
export const policyToPriceForm=(p)=>({offeringId:p.offeringId,units:(p.pricingUnits||[]).map(unit=>({type:unit.type,amount:unit.amountCents?String(unit.amountCents/100):'0',modeId:unit.modeId||p.modeId||'',currency:unit.currency||p?.currency||'CAD',includedQuantity:unit.includedQuantity??p.includedQuantity??'',factors:unit.factors||[]})),conditions:p.conditions||[]});
// Each fee category holds its own price. Totals come only from these fee amounts.
export const priceFormToPolicyBody=(f,atomName)=>{
  const units=f.units.filter(unit=>unit.type),first=units[0];
  return {offeringId:f.offeringId,name:atomName,pricingMode:'fixed',...(first?.modeId?{modeId:first.modeId}:{}),currency:first?.currency||'CAD',
    effectiveFrom:'',effectiveUntil:'',priority:0,status:'active',tiers:[],
    pricingUnits:units.map(unit=>({type:unit.type,amountCents:toCents(unit.amount),...(unit.modeId?{modeId:unit.modeId}:{}),currency:unit.currency||'CAD',...(unit.includedQuantity!==''?{includedQuantity:Number(unit.includedQuantity)}:{}),factors:unit.factors||[]})),conditions:f.conditions};
};

export function pricingPolicyBreakdown(policy){
 if(!policy)return [];
 return policy.pricingUnits||[];
}
export const pricingPolicyTotal=policy=>pricingPolicyBreakdown(policy).reduce((sum,unit)=>sum+(unit.amountCents||0),0);
