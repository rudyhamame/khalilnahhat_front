import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyBookingPatches,stageBookingPatch} from './bookingModificationDraft.js';
const request={quoteRevision:2,order:{event:{type:'wedding',date:'2099-01-01'},additional:{notes:'Original'},equipment:[{id:'speaker',name:'Speaker',quantity:1},{id:'mic',name:'Mic',quantity:2}]}};
test('edits accumulate without mutating the saved booking and keep the original revision',()=>{
 let draft=stageBookingPatch(null,request,'event.date','2099-02-02');draft=stageBookingPatch(draft,{...request,quoteRevision:3},'additional.notes','Updated');
 const preview=applyBookingPatches(draft.baseOrder,Object.values(draft.patches));assert.equal(preview.event.date,'2099-02-02');assert.equal(preview.additional.notes,'Updated');assert.equal(request.order.event.date,'2099-01-01');assert.equal(draft.quoteRevision,2);assert.equal(Object.keys(draft.patches).length,2);
});
test('restoring an atom removes its pending edit; equivalent equipment quantities also clear',()=>{
 let draft=stageBookingPatch(null,request,'additional.notes','Changed');draft=stageBookingPatch(draft,request,'additional.notes','Original');assert.equal(draft,null);
 draft=stageBookingPatch(null,request,'equipment',[{id:'speaker',quantity:3}]);draft=stageBookingPatch(draft,request,'equipment',[{id:'mic',quantity:2},{id:'speaker',quantity:1}]);assert.equal(draft,null);
});
test('related custom event fields and rental flags are previewed together',()=>{
 let draft=stageBookingPatch(null,request,'event.type','other');draft=stageBookingPatch(draft,request,'event.title','Dinner');draft=stageBookingPatch(draft,request,'equipment',[]);
 const preview=applyBookingPatches(draft.baseOrder,Object.values(draft.patches));assert.equal(preview.event.type,'other');assert.equal(preview.event.title,'Dinner');assert.equal(preview.rental.requested,false);assert.deepEqual(preview.equipment,[]);assert.equal(request.order.equipment.length,2);
});
test('turning rentals off hides the selection immediately without altering the saved order',()=>{
 const base={...request.order,services:['dj','sound'],rental:{requested:true}};
 const preview=applyBookingPatches(base,[{path:'rental.requested',value:false}]);
 assert.deepEqual(preview.equipment,[]);assert.deepEqual(preview.services,['dj']);assert.equal(base.equipment.length,2);
});
