import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
after(()=>server.close());
const {default:Pipeline,bookingPipelineSteps}=await server.ssrLoadModule('/src/components/BookingStatusPipeline.jsx');
const {default:contract}=await import('../lib/bookingJourneyContract.json',{with:{type:'json'}});
test('each modification shows its recorded Admin or Client badge for both audiences',()=>{
 const modified={createdAt:'2026-01-01',modifications:[{at:'2026-01-02',actorRole:'admin',changes:[]},{at:'2026-01-03',actorRole:'client',changes:[]}],journey:{clientStatus:'requested'}};
 for(const audience of ['admin','client']){
  const html=renderToStaticMarkup(createElement(Pipeline,{request:modified,audience}));
  assert.match(html,/class="bsp-modifier is-admin" aria-label="Modified by Admin">Admin/);
  assert.match(html,/class="bsp-modifier is-client" aria-label="Modified by Client">Client/);
 }
 const legacy={...modified,modifications:[{at:'2026-01-02',changes:[]}]};
 assert.doesNotMatch(renderToStaticMarkup(createElement(Pipeline,{request:legacy})),/bsp-modifier/);
});
const request={createdAt:'2026-11-29T12:00:00Z',quotedAt:'2026-11-29T13:00:00Z',acceptedAt:'2026-11-29T14:00:00Z',
 quoteHistory:[{at:'2026-11-29T13:00:00Z',acceptedAt:'2026-11-29T14:00:00Z'}],bookingStatus:'quote_accepted',
 journey:{clientStatus:'quote_accepted',canRecordDeposit:true,branches:{after:'quote_ready',decisions:[{status:'quote_accepted',reached:true}]}}};
test('only admin pipelines with an undo handler expose rollback controls; corrections remain visible',()=>{
 const html=renderToStaticMarkup(createElement(Pipeline,{request,onAdminUndo(){}}));
 assert.match(html,/aria-label="Undo: Client accepted the booking quote"/);
 const client=renderToStaticMarkup(createElement(Pipeline,{request,audience:'client'}));
 assert.doesNotMatch(client,/bsp-admin-undo/);
 const corrected={...request,acceptedAt:null,bookingStatus:'quote_ready',adminUndoHistory:[{stage:'quote_accepted',stepKey:'quote_accepted-0',stepAt:request.acceptedAt,at:'2026-11-29T15:00:00Z',toStage:'quote_ready'}],journey:{clientStatus:'quote_ready'}};
 const steps=bookingPipelineSteps(corrected).path;
 assert.equal(steps.find(step=>step.key==='quote_accepted-0').undone,true);
 assert.equal(steps.at(-1).key,'admin_undo-0');
 const rendered=renderToStaticMarkup(createElement(Pipeline,{request:corrected,onAdminUndo(){}}));
 assert.match(rendered,/Step undone by admin/);assert.match(rendered,/bsp-undone-label/);
 assert.doesNotMatch(rendered,/aria-label="Undo: Client accepted the booking quote"/);
});
test('acceptance is a single real step after the quote, with client and admin wording',()=>{
 for(const audience of ['client','admin']){
  const path=bookingPipelineSteps(request,{audience}).path;
  assert.deepEqual(path.map(step=>step.key),['requested','quote_ready-0','quote_accepted-0']);
  assert.equal(+new Date(path.at(-1).at),+new Date(request.acceptedAt));
  assert.equal(path.at(-1).label,audience==='client'?'You accepted the booking quote':'Client accepted the booking quote');
  const html=renderToStaticMarkup(createElement(Pipeline,{request,audience,datePlacement:'below-title'}));
  assert.equal((html.match(/data-step="quote_accepted"/g)||[]).length,1);
  assert.match(html,/data-step="quote_accepted"[^>]*aria-current="step"/);
  assert.doesNotMatch(html,/bsp-branches/);
 }
});
test('deposit and booking confirmation have separate steps and real timestamps for each audience',()=>{
 const paid={...request,bookingStatus:'booked',confirmedAt:'2026-11-29T16:00:00Z',payments:[{kind:'deposit',paidAt:'2026-11-29T15:00:00Z',amountCents:3000}],journey:{clientStatus:'booked',isBooked:true}};
 for(const audience of ['client','admin']){
  const path=bookingPipelineSteps(paid,{audience}).path;
  assert.deepEqual(path.slice(-3).map(step=>step.key),['quote_accepted-0','deposit_paid','booked']);
  const deposit=path.find(step=>step.key==='deposit_paid');
  assert.equal(deposit.label,audience==='client'?'Deposit paid':'Deposit received');
  assert.equal(deposit.at,paid.payments[0].paidAt);assert.equal(path.at(-1).at,paid.confirmedAt);
  const html=renderToStaticMarkup(createElement(Pipeline,{request:paid,audience}));
  assert.match(html,/data-step="deposit_paid"/);
 }
});
test('historical acceptance remains a real step after a new modification',()=>{
 const modified={...request,acceptedAt:null,modifiedAt:'2026-11-29T17:00:00Z',bookingStatus:'requested',journey:{clientStatus:'requested'}};
 assert.equal(bookingPipelineSteps(modified).path.filter(step=>step.key.startsWith('quote_accepted-')).length,1);
 assert.equal(bookingPipelineSteps(modified).path.at(-1).key,'modified-0');
});
test('offer, team reply and revised quote remain separate milestones for both audiences',()=>{
 const updated={...request,acceptedAt:null,quoteHistory:[{at:request.quotedAt},{at:'2026-11-29T15:00:00Z'}],
  negotiationHistory:[{revision:1,submittedAt:'2026-11-29T14:00:00Z',resolvedAt:'2026-11-29T15:00:00Z',reply:{message:'Updated prices',at:'2026-11-29T14:59:59Z'}}]};
 for(const audience of ['client','admin']){
  const path=bookingPipelineSteps(updated,{audience}).path;
  assert.deepEqual(path.slice(-3).map(step=>step.key),['offer-1','reply-1','quote_modified-1']);
  assert.notEqual(path.at(-1).label,path.at(-2).label);
 }
});
test('every main milestone has explicit client and admin labels in English and Arabic',()=>{
 for(const [key,stage] of Object.entries(contract.clientStages)){
  for(const field of ['label','labelAr','adminLabel','adminLabelAr'])assert.ok(stage[field],`${key}: ${field}`);
 }
 const client=bookingPipelineSteps(request,{audience:'client',ar:true}).path.at(-1);
 const admin=bookingPipelineSteps(request,{audience:'admin',ar:true}).path.at(-1);
 assert.notEqual(client.label,admin.label);
});

test('quote edits have their own milestone and audience wording; a new booking version starts with quote sent',()=>{
 const changed={...request,acceptedAt:null,quoteHistory:[{at:'2026-11-29T13:00:00Z'},{at:'2026-11-29T15:00:00Z'}]};
 for(const audience of ['client','admin'])for(const ar of [false,true]){
  const path=bookingPipelineSteps(changed,{audience,ar}).path;
  assert.equal(path.at(-1).key,'quote_modified-1');assert.equal(path.at(-1).label,ar?'تم تعديل عرض سعر الحجز':'Booking quote modified');
  const html=renderToStaticMarkup(createElement(Pipeline,{request:changed,audience,ar}));
  assert.match(html,/data-step="quote_modified"/);
  if(!ar)assert.ok(html.includes(audience==='client'?'The team modified your booking quote.':'You sent the modified quote.'));
  const fresh=bookingPipelineSteps({...changed,modifiedAt:'2026-11-29T14:00:00Z'},{audience,ar}).path;
  assert.equal(fresh.at(-1).key,'quote_ready-1');
 }
});
