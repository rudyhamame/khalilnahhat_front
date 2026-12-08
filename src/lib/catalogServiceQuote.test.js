import test from 'node:test';import assert from 'node:assert/strict';
import {createEventOrder,registerServiceChoiceFields,normalizeEventOrder} from './eventOrderCore.mjs';
import {bookingSubmissionPayload} from './submitBooking.js';
import {sortQuoteLines,quoteLineName} from './quoteAtoms.js';
import {buildQuoteDraft,quoteDraftTotals} from './bookingQuoteDraft.js';
const catalog=[{id:'event-coordination',kind:'service',serviceType:'offering',name:'Event Coordination',bookingSection:4,isActive:true},{id:'new-service',kind:'service',serviceType:'offering',name:'A newly added service',bookingSection:7,isActive:true},{id:'sound',kind:'service',name:'Sound Systems'}];
test('any catalogue offering stays a separately priced service from submission through client quote totals',()=>{
 registerServiceChoiceFields(catalog);
 try{
  let order=createEventOrder();order.services=['dj','rental'];order.music.djRequested=true;order.rental.requested=true;order.equipment=[{id:'speaker',name:'Speaker',quantity:2}];
  order.music.serviceChoices={'event-coordination':{requested:true},'new-service':{requested:true}};order=normalizeEventOrder(order);
  const payload=bookingSubmissionPayload(order);
  assert.deepEqual(payload.items.filter(row=>row.category==='service').map(row=>row.serviceId),['svc-dj','svc-rental','svc-event-coordination','svc-new-service']);
  const items=payload.items.map(row=>({...row,unitPrice:row.serviceId==='svc-rental'?100:50}));
  const client=buildQuoteDraft({order,items,quotedAt:'2026-12-08T05:00:00Z'},null,null,{editable:false});
  const lines=sortQuoteLines(client.items,catalog,[]);
  assert.equal(lines.find(row=>row.line.serviceId==='svc-event-coordination').code,'03.04.01');
  assert.equal(lines.find(row=>row.line.serviceId==='svc-new-service').code,'03.07.01');
  assert.equal(quoteLineName(lines.find(row=>row.line.serviceId==='svc-new-service').line,catalog),'A newly added service');
  assert.equal(quoteDraftTotals(client).subtotal,250,'rental equipment is counted once, with both custom services included');
  assert.ok(!sortQuoteLines([{serviceId:'svc-sound',category:'service'}],catalog,[]).length,'equipment group is not a service line');
 }finally{registerServiceChoiceFields([]);}
});
