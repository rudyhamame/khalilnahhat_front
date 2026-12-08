import test from 'node:test';
import assert from 'node:assert/strict';
import {createEventOrder} from './eventOrderCore.mjs';
import {mergeGuestDraft} from './mergeGuestDraft.mjs';

test('guest answers fill what the account left empty, and the account wins on a conflict',()=>{
 const account=createEventOrder();account.customer.firstName='Ada';account.customer.lastName='Client';account.event.type='birthday';account.event.venue.name='Account Hall';
 const guest=createEventOrder();guest.customer.firstName='Ignored';guest.customer.lastName='Name';guest.event.type='wedding';guest.event.guestCount=80;guest.event.venue.name='Guest Hall';guest.event.venue.city='Toronto';guest.music.genres=['House'];guest.music.suggestedSongs=[{phase:'intro',song:'A'}];
 const merged=mergeGuestDraft(account,guest);
 assert.equal(merged.customer.firstName,'Ada');
 assert.equal(merged.event.type,'birthday');assert.equal(merged.event.venue.name,'Account Hall');
 assert.equal(merged.event.guestCount,80);assert.equal(merged.event.venue.city,'Toronto');
 assert.deepEqual(merged.music.genres,['House']);assert.deepEqual(merged.music.suggestedSongs,[{phase:'intro',song:'A'}]);
});
test('equipment from the guest draft is added once',()=>{
 const account=createEventOrder();account.equipment=[{id:'speaker',name:'Speaker',quantity:2}];
 const guest=createEventOrder();guest.equipment=[{id:'speaker',name:'Speaker',quantity:9},{id:'mic',name:'Mic',quantity:1}];
 assert.deepEqual(mergeGuestDraft(account,guest).equipment.map(item=>[item.id,item.quantity]),[['speaker',2],['mic',1]]);
});
test('guest service choices survive empty maps and preserve explicit account decisions',()=>{
 const account=createEventOrder(),guest=createEventOrder();
 guest.music.serviceChoices={'photo-booth':{requested:true,details:'Backdrop'}};
 assert.deepEqual(mergeGuestDraft(account,guest).music.serviceChoices,guest.music.serviceChoices);
 account.music.serviceChoices={'photo-booth':{requested:false,details:null}};
 const merged=mergeGuestDraft(account,guest);
 assert.equal(merged.music.serviceChoices['photo-booth'].requested,false);
 assert.equal(merged.music.serviceChoices['photo-booth'].details,'Backdrop');
});
