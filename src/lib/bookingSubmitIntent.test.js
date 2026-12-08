import test from 'node:test';import assert from 'node:assert/strict';
import {createEventOrder} from './eventOrderCore.mjs';
import {beginBookingSubmitIntent,hasBookingSubmitIntent,consumeBookingSubmitIntent,clearBookingSubmitIntent} from './bookingSubmitIntent.mjs';
const storage=()=>{const rows=new Map();return {getItem:key=>rows.get(key)||null,setItem:(key,value)=>rows.set(key,value),removeItem:key=>rows.delete(key)};};
const order=()=>{const value=createEventOrder();value.customer.email='client@example.test';value.event.type='wedding';value.event.date='2099-06-20';return value;};
test('only an explicit fresh intent for the same draft and account permits one resume',()=>{const s=storage(),value=order(),options={storage:s,order:value,email:'client@example.test',now:1000};assert.equal(hasBookingSubmitIntent(options),false);beginBookingSubmitIntent(value,{storage:s,now:1000});assert.equal(hasBookingSubmitIntent(options),true);assert.equal(hasBookingSubmitIntent({...options,email:'other@example.test'}),false);assert.equal(hasBookingSubmitIntent({...options,order:{...value,event:{...value.event,date:'2099-06-21'}}}),false);assert.equal(consumeBookingSubmitIntent(options),true);assert.equal(consumeBookingSubmitIntent(options),false);});
test('expired, future, corrupt and unavailable session state cannot resume a booking',()=>{const s=storage(),value=order();beginBookingSubmitIntent(value,{storage:s,now:1000});assert.equal(hasBookingSubmitIntent({storage:s,now:1000+15*60000}),false);assert.equal(hasBookingSubmitIntent({storage:s,now:0}),false);assert.equal(hasBookingSubmitIntent({storage:{getItem:()=>'{'}}),false);assert.equal(hasBookingSubmitIntent({storage:{getItem:()=>{throw Error('blocked');}}}),false);clearBookingSubmitIntent(s);assert.equal(hasBookingSubmitIntent({storage:s,now:1000}),false);});
test('profile import does not change the reviewed event identity',()=>{const s=storage(),value=order();beginBookingSubmitIntent(value,{storage:s,now:1000});assert.equal(hasBookingSubmitIntent({storage:s,now:1100,email:'client@example.test',order:{...value,accountDetailsImported:true,customer:{...value.customer,firstName:'Account name'}}}),true);});
test('renewing a private attachment link preserves the handoff, but replacing the file does not',()=>{
 const s=storage(),value=order();
 value.references.photos=[{name:'Venue',url:'https://vps-ba7fb4cb.vps.ovh.ca/khalil-media/venue.jpg?expires=100&signature=old'}];
 beginBookingSubmitIntent(value,{storage:s,now:1000});
 const renewed={...value,references:{...value.references,photos:[{name:'Venue',url:'https://vps-ba7fb4cb.vps.ovh.ca/khalil-media/venue.jpg?expires=200&signature=new'}]}};
 assert.equal(hasBookingSubmitIntent({storage:s,now:1100,order:renewed,email:'client@example.test'}),true);
 const replaced={...renewed,references:{...renewed.references,photos:[{name:'Venue',url:'https://vps-ba7fb4cb.vps.ovh.ca/khalil-media/other.jpg?expires=200&signature=new'}]}};
 assert.equal(hasBookingSubmitIntent({storage:s,now:1100,order:replaced,email:'client@example.test'}),false);
});
test('service catalogue hydration and display metadata cannot invalidate reviewed choices',async()=>{
 const {registerServiceChoiceFields}=await import('./eventOrderCore.mjs');
 registerServiceChoiceFields([]);
 try{
  const s=storage(),value=order();value.music.serviceChoices={'photo-booth':{requested:true,details:'Backdrop'}};
  beginBookingSubmitIntent(value,{storage:s,now:1000});
  registerServiceChoiceFields([{id:'photo-booth',kind:'service',serviceType:'offering',name:'Photo Booth',bookingSection:4,hasBookingDetails:true}]);
  assert.equal(hasBookingSubmitIntent({storage:s,now:1100,order:value,email:'client@example.test'}),true);
  const edited=structuredClone(value);edited.music.serviceChoices['photo-booth'].requested=false;
  assert.equal(hasBookingSubmitIntent({storage:s,now:1100,order:edited,email:'client@example.test'}),false);
 }finally{registerServiceChoiceFields([]);}
});
test('a mismatched consumer cannot destroy the permission needed by the matching guest migration',()=>{
 const s=storage(),value=order();beginBookingSubmitIntent(value,{storage:s,now:1000});
 assert.equal(consumeBookingSubmitIntent({storage:s,now:1100,order:createEventOrder(),email:'client@example.test'}),false);
 assert.equal(hasBookingSubmitIntent({storage:s,now:1100,order:value,email:'client@example.test'}),true);
});
