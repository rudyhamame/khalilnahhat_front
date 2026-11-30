import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoucherOfferGate,quoteDiscountDefaults} from './bookingVoucher.js';
import {quoteTotals} from './quoteTotals.mjs';
test('clearing an automatically offered voucher never adds it back',()=>{
 const gate=createVoucherOfferGate(),state={ready:true,token:'test',code:'',optOut:false};
 assert.equal(gate(state),true);assert.equal(gate({...state,code:'OFFER'}),false);assert.equal(gate(state),false);
});
test('an existing voucher, delayed account load and explicit opt-out are respected',()=>{
 const gate=createVoucherOfferGate(),state={ready:true,token:'test',code:'',optOut:false};
 assert.equal(gate({...state,ready:false}),false);assert.equal(gate({...state,optOut:true}),false);
 assert.equal(gate({...state,code:'EXISTING'}),false);assert.equal(gate(state),false);
});
test('new quotes apply validated percentage and amount vouchers before tax',()=>{
 const request={discountType:'amount',discountValue:0,voucher:{code:'SAVE20',kind:'percent',percent:20}};
 const percent=quoteDiscountDefaults(request);
 assert.deepEqual(percent,{discountType:'percent',discountValue:20});
 const totals=quoteTotals({...percent,items:[{quantity:2,unitPrice:100}],taxPercent:13});
 assert.equal(totals.discount,40);assert.equal(totals.total,180.8);
 assert.deepEqual(quoteDiscountDefaults({...request,voucher:{code:'SAVE50',kind:'amount',amountCents:5050}}),{discountType:'amount',discountValue:50.5});
});
test('voucher defaults preserve manual zero, existing discounts and published quotes',()=>{
 const request={discountType:'amount',discountValue:0,voucher:{code:'SAVE20',kind:'percent',percent:20}};
 assert.deepEqual(quoteDiscountDefaults(request,{discountType:'amount',discountValue:0}),{discountType:'amount',discountValue:0});
 assert.deepEqual(quoteDiscountDefaults({...request,discountValue:35}),{discountType:'amount',discountValue:35});
 assert.deepEqual(quoteDiscountDefaults({...request,quotedAt:'2026-11-28T15:00:00Z'}),{discountType:'amount',discountValue:0});
 assert.deepEqual(quoteDiscountDefaults({...request,modifiedAt:'2026-11-29T15:00:00Z'}),{discountType:'percent',discountValue:20});
});
test('a typed code without a validated voucher never creates a discount',()=>{
 for(const voucher of [null,{code:'INVALID',kind:'percent',percent:150},{code:'INVALID',kind:'amount',amountCents:-100}])assert.deepEqual(quoteDiscountDefaults({order:{additional:{voucherCode:'SAVE99'}},voucher}),{discountType:'amount',discountValue:0});
});
