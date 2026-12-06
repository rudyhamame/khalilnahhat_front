import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookingNextAction} from './bookingNextAction.js';
const plan=(status,stage,journey={},options={})=>bookingNextAction({status,journey:{clientStatus:stage,...journey}},options);
const ids=result=>result.actions.map(action=>action.id);
test('admin next actions follow availability, quote, acceptance, payment and closed stages',()=>{
 assert.deepEqual(ids(plan('pending','requested',{repriceable:true},{admin:true})),['confirmDate','unavailable']);
 assert.deepEqual(ids(plan('pending','modified',{repriceable:true},{admin:true})),['confirmDate','unavailable']);
 assert.deepEqual(ids(plan('pending','available',{repriceable:true},{admin:true})),['completeMeeting','contact']);
 assert.deepEqual(ids(plan('pending','meeting_completed',{repriceable:true},{admin:true,tab:'quote'})),['quote']);
 assert.deepEqual(ids(plan('changes_requested','quote_ready',{repriceable:true},{admin:true,tab:'quote'})),['quote']);
 assert.deepEqual(ids(plan('quoted','quote_ready',{awaitingClient:true,repriceable:true},{admin:true})),['quote']);
 assert.deepEqual(ids(plan('accepted','quote_ready',{canRecordDeposit:true},{admin:true})),['deposit']);
 assert.deepEqual(ids(plan('accepted','deposit_paid',{},{admin:true})),['deposit']);
 assert.deepEqual(ids(plan('confirmed','booked',{isBooked:true},{admin:true})),[]);
 assert.deepEqual(ids(plan('expired','quote_ready',{extendable:true},{admin:true})),['reactivate']);
 assert.deepEqual(ids(plan('cancelled',null,{repriceable:true},{admin:true})),[]);
});
test('client sees only appropriate actions: waiting, availability options, quote decision, deposit, planning',()=>{
 assert.deepEqual(ids(plan('pending','requested')),[]);
 assert.deepEqual(ids(plan('pending','available')),['meeting']);
 assert.deepEqual(ids(plan('pending','unavailable',{canDiscussAvailability:true})),['reschedule','meeting']);
 assert.deepEqual(ids(plan('quoted','quote_ready',{awaitingClient:true,canNegotiate:true})),['quote','acceptQuote','negotiate']);
 assert.deepEqual(ids(plan('accepted','quote_ready',{canRecordDeposit:true})),['deposit']);
 assert.deepEqual(ids(plan('accepted','deposit_paid')),[]);
 assert.deepEqual(ids(plan('confirmed','booked',{isBooked:true})),[]);
 assert.deepEqual(ids(plan('expired','quote_ready')),['contact']);
 assert.deepEqual(ids(plan('cancelled',null)),[]);
});
test('pending modifications take priority over status actions for either audience',()=>{
 for(const admin of [true,false]){const result=plan('quoted','quote_ready',{awaitingClient:true,repriceable:true},{admin,pending:3});assert.equal(result.label,'Submit your changes');assert.deepEqual(result.actions,[]);}
 assert.equal(bookingNextAction(null),null);
 assert.equal(plan('pending','requested',{}, {ar:true}).label,'انتظار التحقق من التوافر');
});

test('opening the Quote tab never turns a pipeline action into publication',()=>{
 for(const [status,stage,journey] of [['pending','meeting_completed',{repriceable:true}],['changes_requested','quote_ready',{repriceable:true}],['quoted','quote_ready',{repriceable:true,awaitingClient:true}]]){
  for(const tab of ['details','quote']){
   const next=plan(status,stage,journey,{admin:true,tab});
   assert.deepEqual(ids(next),['quote']);assert.equal(next.actions[0].label,status==='quoted'?'Edit quote':'Prepare quote');
  }
 }
});
