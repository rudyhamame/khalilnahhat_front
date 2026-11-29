import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEventOrder} from './eventOrderCore.mjs';
import {sectionLines,submittedSectionLines} from './bookingReviewModel.js';
import {bookingGoal} from './bookingGoals.js';
const catalog=[{id:'sound',bookingServiceId:'sound',name:'Sound',equipment:[{id:'speaker',name:'Speaker',quantity:1}]}];
for(const read of [sectionLines,submittedSectionLines]){
 test(`${read.name}: No hides DJ, MC and equipment atoms, including previously saved answers`,()=>{
  const order=createEventOrder();Object.assign(order.music,{djRequested:false,mcRequested:false,genres:['Pop'],mcLanguagePairs:[{language:'English',dialect:''}]});order.rental.requested=false;order.services=['sound'];order.equipment=[{id:'speaker',quantity:1}];
  const lines=read(order,bookingGoal('music'),false,catalog).lines;
  for(const key of ['music.djRequested','music.mcRequested','rental.requested'])assert.ok(lines.some(line=>line.key===key),key);
  assert.ok(!lines.some(line=>line.key==='music.mcLanguagePairs'));assert.ok(!lines.some(line=>line.key==='music.genres'));assert.ok(!lines.some(line=>line.category||line.key==='equipment'));
 });
 test(`${read.name}: Yes shows the dependent service atoms again`,()=>{
  const order=createEventOrder();order.music.djRequested=true;order.music.mcRequested=true;order.rental.requested=true;
  const lines=read(order,bookingGoal('music'),false,catalog).lines;
  assert.ok(lines.some(line=>line.key==='music.mcLanguagePairs'));assert.ok(lines.some(line=>line.key==='music.genres'));assert.ok(lines.some(line=>line.category));
 });
}

for(const read of [sectionLines,submittedSectionLines])test(`${read.name}: rental No hides saved setup notes and Yes restores them`,()=>{
 const order=createEventOrder();order.event.setup.requirements='Loading entrance at rear';order.rental.requested=false;
 const rows=()=>['music','event','additional'].flatMap(id=>read(order,bookingGoal(id),false,catalog).lines);
 assert.ok(!rows().some(line=>line.key==='event.setup.requirements'));
 order.rental.requested=true;assert.ok(rows().some(line=>line.key==='event.setup.requirements'));
 assert.equal(order.event.setup.requirements,'Loading entrance at rear');
});
