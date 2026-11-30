import {test} from 'node:test';
import assert from 'node:assert/strict';
import {offerInCurrentCycle,quoteForCurrentCycle} from './bookingQuoteCycle.js';
const request={modifiedAt:'2026-11-29T21:30:00Z',quotedAt:'2026-11-29T20:00:00Z',quoteRevision:4,
 items:[{serviceId:'speaker',quantity:3,unitPrice:120}],discountValue:15,deposit:948.97,
 negotiation:{revision:2,submittedAt:'2026-11-29T20:10:00Z'},negotiationHistory:[{revision:2,submittedAt:'2026-11-29T20:10:00Z'}]};
test('legacy modified bookings never seed the working quote from the previous cycle',()=>{
 const clean=quoteForCurrentCycle(request);
 assert.equal(clean.negotiation,null);assert.equal(clean.items[0].unitPrice,null);
 assert.equal(clean.discountValue,0);assert.equal(clean.deposit,0);assert.equal(clean.quotedAt,null);
 assert.equal(clean.quoteRevision,4);assert.equal(clean.items[0].quantity,3);
 assert.deepEqual(clean.negotiationHistory,request.negotiationHistory);
 assert.equal(request.items[0].unitPrice,120);
});
test('offers and newly published quotes after the modification belong to the current cycle',()=>{
 assert.equal(offerInCurrentCycle(request,request.negotiation),false);
 const offer={revision:3,submittedAt:'2026-11-29T21:45:00Z'};
 assert.equal(offerInCurrentCycle(request,offer),true);
 const current=quoteForCurrentCycle({...request,quotedAt:'2026-11-29T21:40:00Z',negotiation:offer});
 assert.equal(current.items[0].unitPrice,120);assert.equal(current.discountValue,15);assert.equal(current.negotiation,offer);
});
test('settled booking prices remain intact',()=>{
 assert.equal(quoteForCurrentCycle({...request,journey:{isBooked:true}}).items[0].unitPrice,120);
 assert.equal(quoteForCurrentCycle({...request,payments:[{amountCents:100,voided:false}]}).deposit,948.97);
});
test('reported deposits protect the current quote during contact-only profile synchronization',()=>{
 assert.equal(quoteForCurrentCycle({...request,depositSentAt:'2026-11-29T20:30:00Z'}).items[0].unitPrice,120);
});
