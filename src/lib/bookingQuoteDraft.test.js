import test from 'node:test';
import assert from 'node:assert/strict';
import {buildQuoteDraft,patchQuoteDraft,quoteDraftTotals} from './bookingQuoteDraft.js';
const request=()=>({id:'one',quoteRevision:2,items:[{serviceId:'svc-dj',quantity:1,unitPrice:null}],discountType:'amount',deposit:0});
test('admin typing before defaults arrive survives refresh; untouched terms load once',()=>{
 const source=request();let draft=patchQuoteDraft(source,null,{prices:{'svc-dj':'875'},adminNote:'Keep this'},null);
 draft=buildQuoteDraft(JSON.parse(JSON.stringify(source)),draft,{validDays:10,paymentInstructions:'Bank transfer',paymentOptions:['bank_transfer']});
 assert.equal(draft.prices['svc-dj'],'875');assert.equal(draft.adminNote,'Keep this');assert.equal(draft.validDays,10);assert.equal(draft.paymentInstructions,'Bank transfer');
 const edited=patchQuoteDraft(source,draft,{paymentInstructions:''},{validDays:10,paymentInstructions:'Bank transfer'});
 assert.equal(buildQuoteDraft(source,edited,{paymentInstructions:'New defaults'}).paymentInstructions,'');
});
test('new quote or modification revision resets stale pricing, but unchanged polling preserves it',()=>{
 const source=request(),edited=patchQuoteDraft(source,null,{prices:{'svc-dj':'900'}},{});
 assert.equal(buildQuoteDraft({...source},edited,{}).prices['svc-dj'],'900');
 assert.equal(buildQuoteDraft({...source,quoteRevision:3},edited,{}).prices['svc-dj'],'');
 const changed={...source,modifiedAt:'2099-01-02',quotedAt:'2099-01-01',items:[{serviceId:'svc-dj',quantity:1,unitPrice:900}],discountValue:50};
 const clean=buildQuoteDraft(changed,edited,{});assert.equal(clean.prices['svc-dj'],'');assert.equal(clean.discountValue,0);
});
test('client and admin use identical quote arithmetic, rental rollup and deposit percentages',()=>{
 const source={...request(),quotedAt:'2099-01-01',items:[{serviceId:'svc-rental',quantity:1,unitPrice:9999},{serviceId:'speaker',quantity:3,unitPrice:100}],taxPercent:13,deposit:50};
 const admin=buildQuoteDraft(source,null,{}),client=buildQuoteDraft(source,null,null,{editable:false});
 assert.deepEqual(quoteDraftTotals(admin),quoteDraftTotals(client));assert.equal(quoteDraftTotals(client).subtotal,300);
 const percentage={...admin,depositType:'percent',depositPercent:20};assert.equal(quoteDraftTotals(percentage).deposit,67.8);
});

test('a modified booking retains its validated voucher while starting a clean quote',()=>{
 const source={...request(),modifiedAt:'2099-01-02',quotedAt:'2099-01-01',voucher:{code:'SAVE20',kind:'percent',percent:20},discountType:'amount',discountValue:50,items:[{serviceId:'svc-dj',quantity:1,unitPrice:900}]};
 const clean=buildQuoteDraft(source,null,{});assert.equal(clean.prices['svc-dj'],'');assert.equal(clean.discountType,'percent');assert.equal(clean.discountValue,20);
 const priced=patchQuoteDraft(source,clean,{prices:{'svc-dj':'1000'}},{});assert.equal(quoteDraftTotals(priced).discount,200);
 const manual=patchQuoteDraft(source,priced,{discountType:'amount',discountValue:0},{});assert.equal(buildQuoteDraft({...source},manual,{}).discountValue,0);
 const amount=buildQuoteDraft({...source,voucher:{code:'SAVE50',kind:'amount',amountCents:5000}},null,{});assert.equal(amount.discountValue,50);assert.equal(amount.discountType,'amount');
});
test('a late validated voucher updates untouched defaults without losing entered prices or a manual discount',()=>{
 const source={...request(),modifiedAt:'2099-01-02',order:{additional:{voucherCode:'SAVE10'}}};
 const typed=patchQuoteDraft(source,null,{prices:{'svc-dj':'1000'}},{});
 const loaded={...source,voucher:{code:'SAVE10',kind:'percent',percent:10}};
 const updated=buildQuoteDraft(loaded,typed,{});assert.equal(updated.prices['svc-dj'],'1000');assert.equal(updated.discountType,'percent');assert.equal(updated.discountValue,10);
 const manual=patchQuoteDraft(source,typed,{discountType:'amount',discountValue:0},{});assert.equal(buildQuoteDraft(loaded,manual,{}).discountValue,0);
});

test('new and modified quote deposits start blank and explicit entries survive refresh',()=>{
 const source={...request(),deposit:0,depositAmount:0};
 assert.equal(buildQuoteDraft(source,null,{}).depositAmount,'');
 assert.equal(buildQuoteDraft({...source,modifiedAt:'2099-01-02',quotedAt:'2099-01-01',deposit:300},null,{}).depositAmount,'');
 const entered=patchQuoteDraft(source,null,{depositAmount:'150'},{});assert.equal(buildQuoteDraft(source,entered,{}).depositAmount,'150');
 const zero=patchQuoteDraft(source,null,{depositAmount:'0'},{});assert.equal(buildQuoteDraft(source,zero,{}).depositAmount,'0');
 assert.equal(buildQuoteDraft({...source,quotedAt:'2099-01-01',deposit:300},null,{}).depositAmount,300);
 assert.equal(buildQuoteDraft({...source,deposit:300},null,null,{editable:false}).depositAmount,300);
});
test('a selected new service is added to the admin quote for pricing without altering the published client quote',()=>{
 const input={...request(),order:{services:['dj'],music:{serviceChoices:{'event-coordination':{requested:true,name:'Event Coordination'},'photo-booth':{requested:false}}}}};
 const admin=buildQuoteDraft(input,null,{}, {editable:true});
 assert.equal(admin.items.find(row=>row.serviceId==='svc-event-coordination').name,'Event Coordination');
 assert.equal(admin.prices['svc-event-coordination'],'');
 assert.ok(!admin.items.some(row=>row.serviceId==='svc-photo-booth'));
 const client=buildQuoteDraft(input,null,null,{editable:false});
 assert.deepEqual(client.items,input.items);
});
