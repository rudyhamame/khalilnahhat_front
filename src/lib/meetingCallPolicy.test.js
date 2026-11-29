import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canStartMeetingCall,meetingOfferAction,meetingPresenceVisible} from './meetingCallPolicy.js';
const start=Date.parse('2099-01-01T12:00:00Z'),appointment={start:new Date(start).toISOString(),durationMin:30};
test('a client can never initiate a call, even during an active appointment',()=>{
 assert.equal(canStartMeetingCall({role:'guest',appointment},start),false);
 assert.equal(canStartMeetingCall({role:'host',appointment},start),true);
 assert.equal(canStartMeetingCall({role:'host'},start),false);
 assert.equal(canStartMeetingCall({role:'host',appointment},start-31*60000),false);
});
test('only idle clients ring for a new host call; an admin never rings from a client signal',()=>{
 assert.equal(meetingOfferAction({role:'guest',state:'idle',hasPeer:false}), 'incoming');
 assert.equal(meetingOfferAction({role:'host',state:'idle',hasPeer:false}), 'ignore');
 for(const role of ['host','guest']){
  assert.equal(meetingOfferAction({role,state:'idle',hasPeer:false,renegotiate:true}),'ignore');
  assert.equal(meetingOfferAction({role,state:'active',hasPeer:true,renegotiate:true}),'renegotiate');
  assert.equal(meetingOfferAction({role,state:'active',hasPeer:false,renegotiate:true}),'ignore');
 }
});

test('admin presence is visible only from the exact booked start through its end',()=>{
 assert.equal(meetingPresenceVisible(null,start),false);
 assert.equal(meetingPresenceVisible(appointment,start-1),false);
 assert.equal(meetingPresenceVisible(appointment,start),true);
 assert.equal(meetingPresenceVisible(appointment,start+30*60000),true);
 assert.equal(meetingPresenceVisible(appointment,start+30*60000+1),false);
 assert.equal(meetingPresenceVisible({start:'invalid'},start),false);
});
