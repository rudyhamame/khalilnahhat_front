import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingWorkflowState,clientBookingJourney} from './clientBookingJourney.js';
import {createBookingWorkflow} from './bookingWorkflowCore.mjs';
import {quoteTotals} from './quoteTotals.mjs';
import contract from './bookingJourneyContract.json' with {type:'json'};
const workflow=createBookingWorkflow(contract,{quoteTotals});
test('deposit sent, received, confirmed and fully paid remain distinct; client withdrawal closes after payment',()=>{
 const request={status:'accepted',items:[{serviceId:'svc-dj',quantity:1,unitPrice:100}],depositAmount:20,payments:[]};
 assert.equal(workflow.stageOf(request),'quote_accepted');assert.equal(bookingWorkflowState(request).clientCancellable,true);
 for(const patch of [{depositSentAt:'2099-01-01'}, {payments:[{amountCents:1000}]}])assert.equal(bookingWorkflowState({...request,...patch}).clientCancellable,false);
 assert.equal(workflow.stageOf({...request,depositSentAt:'2099-01-01'}),'deposit_sent');
 assert.equal(workflow.stageOf({...request,payments:[{amountCents:1000}]}),'deposit_paid');
 assert.equal(workflow.stageOf({...request,status:'confirmed',payments:[{amountCents:2000}]}),'booked');
 assert.equal(workflow.stageOf({...request,status:'confirmed',payments:[{amountCents:10000}]}),'paid_in_full');
 assert.equal(bookingWorkflowState({...request,status:'confirmed',payments:[]}).clientCancellable,false);
});
test('a stale server permission cannot reopen client withdrawal or an expired quote action',()=>{
 const request={status:'accepted',deposit:20,depositSentAt:'2099-01-01',journey:{clientCancellable:true,canReportDeposit:true,canRecordDeposit:true}};
 assert.equal(clientBookingJourney(request).clientCancellable,false);assert.equal(clientBookingJourney(request).canReportDeposit,false);
 const expired=bookingWorkflowState({status:'quoted',expiresAt:'2000-01-01',journey:{awaitingClient:true}});assert.equal(expired.expired,true);assert.equal(expired.clientCancellable,false);
});

test('accepted quotes do not expire even when an older API reports expires true',()=>{
 const policy=bookingWorkflowState({status:'accepted',acceptedAt:'2026-11-29',expiresAt:'2000-01-01',deposit:300,journey:{expires:true,canRecordDeposit:true}});
 assert.equal(policy.expired,false);assert.equal(policy.canReportDeposit,true);
});
