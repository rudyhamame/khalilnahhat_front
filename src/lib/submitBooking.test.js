import test from 'node:test';
import assert from 'node:assert/strict';
import {createEventOrder,contract} from './eventOrderCore.mjs';
import {submitBooking,bookingSubmissionPayload} from './submitBooking.js';
const capabilities={canonicalOrder:true,schemaVersion:contract.version,idempotentSubmission:true,draftConversation:true,conversationReceipt:true};
function fixture(){
 let order=createEventOrder();Object.assign(order.customer,{firstName:'Test',lastName:'Client',email:'client@example.invalid',phone:'4165551234',contactMethod:'email',phoneContact:'call'});Object.assign(order.event,{type:'wedding',date:'2099-06-20',startTime:'18:00',endTime:'02:00',guestCount:100});Object.assign(order.event.venue,{name:'Venue',address:'1 Example St',city:'Toronto',postalCode:'M1A 1A1',province:'Ontario',country:'Canada',setting:'indoor'});order.accountDetailsImported=true;order.equipment=[{id:'speaker',name:'Speaker',quantity:2}];order.rental.requested=true;order.services=['rental'];
 const actions=[];let identity;
 const draft={draftId:'draft-one',token:'fake',getOrder:()=>order,setField(path,value){order={...order,references:{...order.references,[path.split('.').at(-1)]:value}};},flushConversation:async()=>({messageIds:['message-one']}),save:async value=>{actions.push('save');order=value;return true;},finish:async()=>{actions.push('finish');return true;}};
 const args={draft,storageKey:'unit-test',get identity(){return identity;},onIdentity:value=>{identity=value;},createRequest:async payload=>{actions.push('submit');return {item:{id:'booking-one',requestNumber:'ECHO-TEST',payload}};}};
 const deps={request:async()=>capabilities,upload:async()=>{actions.push('upload');return [{name:'Photo',url:'https://res.cloudinary.com/unit/image/upload/v1/khalil/event-references/image.jpg'}];},unstage:async()=>actions.push('unstage')};
 return {args,deps,actions,get order(){return order;},set order(value){order=value;}};
}
test('submission is built exclusively from the reviewed canonical equipment and keeps its durable receipt',async()=>{
 const f=fixture();const result=await submitBooking(f.args,f.deps);
 assert.equal(result.receipt,'ECHO-TEST');assert.equal(result.retired,true);
 assert.deepEqual(f.actions,['save','submit','finish']);
 assert.equal(result.item.payload.items.find(line=>line.serviceId==='speaker').quantity,2);
 assert.equal(result.item.payload.conversationMessageIds,undefined);
 const payload=bookingSubmissionPayload({...f.order,equipment:[]});assert.equal(payload.items.some(line=>line.serviceId==='speaker'),false);
});
test('unsupported server and invalid draft do not upload or submit anything',async()=>{
 const f=fixture();await assert.rejects(submitBooking(f.args,{...f.deps,request:async()=>({})}),error=>error.code==='BOOKING_SERVER_INCOMPATIBLE');assert.deepEqual(f.actions,[]);
 f.order={...f.order,event:{...f.order.event,date:null}};
 await assert.rejects(submitBooking(f.args,f.deps),error=>error.code==='BOOKING_DETAILS_REQUIRED');assert.deepEqual(f.actions,[]);
});
test('failed save prevents submission; unchanged retry keeps the identity',async()=>{
 const f=fixture(),save=f.args.draft.save;f.args.draft.save=async()=>false;
 await assert.rejects(submitBooking(f.args,f.deps),error=>error.code==='BOOKING_DRAFT_NOT_SAVED');const id=f.args.identity.id;
 f.args.draft.save=save;const result=await submitBooking(f.args,f.deps);assert.equal(result.item.payload.clientSubmissionId,id);
});
test('failed retirement never hides an already received booking or submits it a second time',async()=>{
 const f=fixture();f.args.draft.finish=async()=>{throw Error('offline');};
 const result=await submitBooking(f.args,f.deps);assert.equal(result.receipt,'ECHO-TEST');assert.equal(result.retired,false);assert.equal(result.cleanupErrors.length,1);assert.equal(f.actions.filter(action=>action==='submit').length,1);
});

test('attachments upload only after compatibility and stay staged when receipt is missing',async()=>{
 const f=fixture();f.order={...f.order,references:{...f.order.references,photos:[{url:'pending:'+'a'.repeat(64),sha256:'a'.repeat(64),name:'Photo'}]}};
 const result=await submitBooking(f.args,f.deps);assert.equal(result.retired,true);assert.deepEqual(f.actions,['upload','save','submit','unstage','finish']);
 const retry=fixture();retry.args.createRequest=async()=>({});
 await assert.rejects(submitBooking(retry.args,retry.deps),error=>error.code==='BOOKING_RECEIPT_MISSING');assert.deepEqual(retry.actions,['save']);
});

test('booking submission has no dependency on conversation saving or AI capabilities',async()=>{
 const f=fixture();f.args.draft.flushConversation=()=>{throw new Error("AI service unavailable");};
 const result=await submitBooking(f.args,{...f.deps,request:async()=>({canonicalOrder:true,schemaVersion:contract.version,idempotentSubmission:true})});
 assert.equal(result.receipt,"ECHO-TEST");assert.equal(result.item.payload.conversationMessageIds,undefined);
});
test('a durable receipt is remembered before draft retirement so reload cannot resubmit a received booking',async()=>{
 const f=fixture();f.args.onReceipt=receipt=>{assert.equal(receipt,'ECHO-TEST');f.actions.push('receipt');};await submitBooking(f.args,f.deps);assert.deepEqual(f.actions,['save','submit','receipt','finish']);
});
