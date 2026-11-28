import test from 'node:test';
import assert from 'node:assert/strict';
import {policyToPriceForm,priceFormToPolicyBody,pricingPolicyBreakdown,pricingPolicyTotal} from './pricingPolicyForm.js';

const policy={offeringId:'dry-ice',baseAmountCents:40000,currency:'CAD',pricingUnits:[{type:'Rental fee',amountCents:0,modeId:'per-unit',currency:'CAD'}],conditions:[]};
test('only fee categories contribute to the displayed breakdown and total',()=>{
 const rows=pricingPolicyBreakdown(policy);
 assert.deepEqual(rows.map(row=>[row.type,row.amountCents]),[['Rental fee',0]]);
 assert.equal(pricingPolicyTotal(policy),0);
 assert.equal(rows.reduce((sum,row)=>sum+row.amountCents,0),pricingPolicyTotal(policy));
});
test('the editor neither loads nor submits a legacy base price',()=>{
 const form=policyToPriceForm(policy),body=priceFormToPolicyBody(form,'Dry Ice Machine');
 assert.equal(Object.hasOwn(form,'baseAmount'),false);assert.equal(Object.hasOwn(body,'baseAmountCents'),false);
 assert.equal(body.pricingUnits[0].amountCents,0);
 const edited=priceFormToPolicyBody({...form,units:[{...form.units[0],amount:'25.50'}]},'Dry Ice Machine');
 assert.equal(pricingPolicyTotal(edited),2550);
});
test('fee-only prices retain their sum and new records have no hidden base',()=>{
 const fees={offeringId:'speaker',pricingUnits:[{type:'Rental fee',amountCents:10000},{type:'Delivery',amountCents:2500}]};
 assert.equal(pricingPolicyBreakdown(fees).length,2);assert.equal(pricingPolicyTotal(fees),12500);
 assert.equal(pricingPolicyTotal(null),0);
});
