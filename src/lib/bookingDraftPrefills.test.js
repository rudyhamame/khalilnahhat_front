import test from 'node:test';import assert from 'node:assert/strict';import {createEventOrder,applyAccountProfile,normalizeEventOrder,updateOrderField,hasEventDraftContent} from './eventOrderCore.mjs';import {restoreBookingProfile,rememberAccountImport} from './bookingDraftPrefills.js';
const user={id:'account',firstName:'Alex',lastName:'Guest',email:'alex@example.test',phoneNumber:'4165551234'};
const storage=()=>{const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};};
const prefilled=()=>applyAccountProfile({...createEventOrder(),accountDetailsImported:true},user);
test('empty service storage cannot block guest restoration as an existing account booking',()=>{
 const order=prefilled();
 assert.equal(hasEventDraftContent(order),false);
 for(const choice of [{},{requested:null},{requested:false},{name:'Entrance',section:'03.04'},{details:'   '}]){
  order.music.serviceChoices={'custom-entrance':choice};
  assert.equal(hasEventDraftContent(order),false,JSON.stringify(choice));
 }
 for(const choice of [{requested:true},{details:'Play the entrance song'}]){
  order.music.serviceChoices={'custom-entrance':choice};
  assert.equal(hasEventDraftContent(order),true,JSON.stringify(choice));
 }
 order.music.serviceChoices={};order.event.type='wedding';
 assert.equal(hasEventDraftContent(order),true,'real event answers still protect an existing account booking');
});
test('empty carts preserve fixed regions without restoring old account prefills or starting a booking',()=>{const next=restoreBookingProfile(prefilled(),user,'one',storage());assert.equal(next.customer.firstName,null);assert.equal(next.customer.email,null);assert.equal(next.accountDetailsImported,false);const review=next;assert.equal(review.event.venue.country,'Canada');assert.equal(review.event.venue.province,'Ontario');assert.equal(hasEventDraftContent(next),false);});
test('an explicit account import survives reload for its own draft and owner only',()=>{const s=storage();rememberAccountImport(user,'one',s);assert.equal(restoreBookingProfile(prefilled(),user,'one',s).customer.firstName,'Alex');assert.equal(restoreBookingProfile(prefilled(),user,'two',s).customer.firstName,null);});
test('event drafts keep their event details but cannot import account information without consent',()=>{const order=prefilled();order.event.type='wedding';order.event.venue.city='Toronto';const next=restoreBookingProfile(normalizeEventOrder(order),user,'one',storage());assert.equal(next.customer.email,null);assert.equal(next.event.venue.country,'Canada');assert.equal(next.event.venue.city,'Toronto');});

test('region defaults remain when the last venue answer is cleared',()=>{
 for(const [key,value] of Object.entries({name:'Hall',address:'1 Main Street',addressDetails:'Unit 2',city:'Toronto',postalCode:'M1M 1M1',setting:'indoor'})){
  const entered=updateOrderField(createEventOrder(),'event.venue.'+key,value);
  assert.equal(entered.event.venue.province,'Ontario',key);assert.equal(entered.event.venue.country,'Canada',key);
  const cleared=updateOrderField(entered,'event.venue.'+key,null);
  assert.equal(cleared.event.venue.province,'Ontario',key);assert.equal(cleared.event.venue.country,'Canada',key);assert.equal(hasEventDraftContent(cleared),false,key);
 }
});
test('event answers, region defaults and location metadata alone do not start a venue',()=>{
 const old=createEventOrder();old.event.type='wedding';Object.assign(old.event.venue,{province:'Ontario',country:'Canada',source:'google',latitude:43,longitude:-79});
 const cleaned=normalizeEventOrder(old);assert.equal(cleaned.event.venue.country,'Canada');assert.equal(cleaned.event.venue.province,'Ontario');
 const spaced=createEventOrder();spaced.event.venue.name='   ';assert.equal(normalizeEventOrder(spaced).event.venue.country,'Canada');assert.equal(hasEventDraftContent(normalizeEventOrder(spaced)),false);
});
