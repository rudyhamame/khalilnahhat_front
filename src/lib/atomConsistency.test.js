import test from 'node:test';import assert from 'node:assert/strict';
import contractAtoms from './contracts/booking-atoms.json' with {type:'json'};
import {setTreeSteps,treeSteps} from './treeCore.js';
import {BOOKING_GOALS} from './bookingGoals.js';
import {sectionLines,submittedSectionLines} from './bookingReviewModel.js';
import {createEventOrder} from './eventOrderCore.mjs';
import {ATOM_KEYS} from './eventPageModel.js';

// The Booking page review, the client and admin dashboards (and the Android apps, which read the same contract) list the SAME data atoms in the SAME order, each once.
const contractKeys=contractAtoms.sections.flatMap(([,keys])=>keys);
test('every surface lists the contract atoms once, in contract order',()=>{
 const previous=treeSteps();setTreeSteps({dj:true,mc:true,rental:true,custom:true});
 try{
 assert.deepEqual(ATOM_KEYS,contractKeys);
 const order=createEventOrder();order.music.djRequested=true;order.music.mcRequested=true;order.rental={...order.rental,requested:true};order.event.type='other';
 const page=BOOKING_GOALS.flatMap(goal=>sectionLines(order,goal,false).lines.map(line=>line.key));
 const dashboards=BOOKING_GOALS.flatMap(goal=>submittedSectionLines(createEventOrder(),goal,false).lines.map(line=>line.key));
 assert.deepEqual(page,contractKeys,'Booking page review');
 assert.deepEqual(dashboards,contractKeys,'client and admin dashboards (every atom, answered or not)');
 }finally{setTreeSteps(previous);}
});
test('rental review and dashboards put setup notes before equipment, including empty optional notes',()=>{
 const rentals=[{id:'sound',name:'Sound systems',bookingServiceId:'rental',equipment:[{id:'speaker',name:'Speaker',availableQuantity:2}]}];
 for(const read of [sectionLines,submittedSectionLines])for(const notes of [null,'Loading entrance at rear']){
  const order=createEventOrder();order.rental.requested=true;order.event.setup.requirements=notes;order.equipment=[{id:'speaker',name:'Speaker',quantity:1}];
  const {lines}=read(order,BOOKING_GOALS.find(goal=>goal.id==='music'),false,rentals);
  const question=lines.findIndex(line=>line.key==='rental.requested'),setup=lines.findIndex(line=>line.key==='event.setup.requirements'),equipment=lines.findIndex(line=>line.key==='service:sound');
  assert.ok(question>=0&&setup===question+1&&equipment===setup+1);
  assert.equal(lines[setup].group,0,'Optional notes stay alongside the rental answer rather than moving below selected equipment');
  assert.equal(lines[equipment].items[0].code,'03.03.03');
 }
});
