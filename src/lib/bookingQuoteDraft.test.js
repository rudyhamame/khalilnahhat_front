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
 const source={...request(),items:[{serviceId:'svc-rental',quantity:1,unitPrice:9999},{serviceId:'speaker',quantity:3,unitPrice:100}],taxPercent:13,deposit:50};
 const admin=buildQuoteDraft(source,null,{}),client=buildQuoteDraft(source,null,null,{editable:false});
 assert.deepEqual(quoteDraftTotals(admin),quoteDraftTotals(client));assert.equal(quoteDraftTotals(client).subtotal,300);
 const percentage={...admin,depositType:'percent',depositPercent:20};assert.equal(quoteDraftTotals(percentage).deposit,67.8);
});
