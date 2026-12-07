import test from 'node:test';
import assert from 'node:assert/strict';
import {isServiceOffering,customServiceOfferings,serviceOfferingAtom} from './serviceOfferings.js';
import {stepsOf,setTreeData,setTreeSteps} from './treeCore.js';
import {rentalServices} from './numberedRentalCatalog.js';
import {withRentalAtoms} from '../echo/docs/bookingAtomTree.js';
import {applyBookingRules,createEventOrder,normalizeEventOrder,validateEventOrder,validValue,fields,updateOrderField} from './eventOrderCore.mjs';
import {fieldCode} from './bookingAtoms.mjs';
import {treeAtomProgress} from './treeAtoms.js';
import {bookingFieldValue} from './bookingPresentation.js';
import {sectionLines,submittedSectionLines} from './bookingReviewModel.js';
import {bookingGoal} from './bookingGoals.js';
import {hasBookingServices} from './bookingFlow.mjs';
const offering={id:'photo-booth',kind:'service',serviceType:'offering',name:'Photo booth',nameAr:'كشك تصوير',isActive:true};
const category={id:'sound',kind:'service',name:'Sound',isActive:true};
test('service offerings mount Echo services without becoming rental categories',()=>{
 assert.ok(isServiceOffering({id:'dj',kind:'service'}));assert.ok(!isServiceOffering(category));
 assert.deepEqual(customServiceOfferings([category,offering,{...offering,id:'hidden',isActive:false}]),[offering]);
 assert.equal(stepsOf([offering]).rental,false);assert.equal(stepsOf([offering]).custom,true);assert.equal(hasBookingServices(stepsOf([offering])),true);
 assert.deepEqual(rentalServices([category,offering]),[category]);
 assert.equal(serviceOfferingAtom('dj'),'music.djRequested');assert.equal(serviceOfferingAtom('mc'),'music.mcRequested');assert.equal(serviceOfferingAtom(offering.id),'music.serviceChoices.photo-booth.requested');
});
test('each catalogue service has its own persisted boolean and section in every review',()=>{
 const second={...offering,id:'event-coordination',name:'Event Coordination',bookingSection:4,hasBookingDetails:true},catalog=[{...offering,bookingSection:5},second,category];
 setTreeData({catalog,equipment:[]});setTreeSteps(stepsOf(catalog));
 try{
  const key=serviceOfferingAtom(second.id),field=fields.find(row=>row.key===key);let order=createEventOrder();
  const tree=withRentalAtoms({catalog}).find(step=>step.code==='03');
  assert.equal(tree.sections.find(section=>section.code==='03.04').title,'Event Coordination');assert.equal(fieldCode(key),'03.04.01');assert.equal(fieldCode(serviceOfferingAtom(offering.id)),'03.05.01');
  assert.ok(!tree.sections.some(section=>section.atoms.some(atom=>atom.key==='music.additionalServices')));
  order=updateOrderField(order,key,false);assert.equal(normalizeEventOrder(order).music.serviceChoices[second.id].requested,false);assert.equal(treeAtomProgress(order).find(atom=>atom.key===key).done,true);
  assert.equal(bookingFieldValue(order,key,false),'No');assert.equal(validValue(field,'yes'),false);
  order=updateOrderField(order,key,true);order=updateOrderField(order,`music.serviceChoices.${second.id}.details`,'Manage the vendors');
  assert.deepEqual(validateEventOrder(order),[]);assert.equal(order.music.serviceChoices[second.id].section,'03.04');
  for(const review of [sectionLines,submittedSectionLines]){const {lines}=review(order,bookingGoal('music'),false);const row=lines.find(row=>row.key===key);assert.equal(row.label,'Event Coordination');assert.equal(row.value,'Yes');assert.ok(lines.some(row=>row.key===`music.serviceChoices.${second.id}.details`));assert.ok(!lines.some(row=>row.key==='music.additionalServices'));}
  applyBookingRules({[key]:{required:true}});assert.equal(treeAtomProgress(order).find(atom=>atom.key===key).required,true);
  const legacy=createEventOrder();delete legacy.music.serviceChoices;legacy.music.additionalServices=[second.id];assert.equal(normalizeEventOrder(legacy).music.serviceChoices[second.id].requested,true);
  setTreeData({catalog:[],equipment:[]});setTreeSteps(stepsOf([]));const rows=submittedSectionLines(order,bookingGoal('music'),false).lines;assert.equal(rows.find(row=>row.key===key).code,'03.04.01');assert.equal(rows.find(row=>row.key===key).value,'Yes');
 }finally{applyBookingRules({});setTreeData({catalog:[],equipment:[]});setTreeSteps({dj:true,mc:true,rental:true});}
});

test('Rental equipment is an offering bound to its existing atom, not an equipment category or extra service',()=>{
 const rental={id:'rental',kind:'service',serviceType:'offering',name:'Event equipment rental',isActive:true,selectionField:'rental.requested'};
 assert.equal(isServiceOffering(rental),true);assert.equal(serviceOfferingAtom('rental'),'rental.requested');assert.equal(fieldCode(serviceOfferingAtom('rental')),'03.03.01');
 assert.deepEqual(customServiceOfferings([rental,offering]),[offering]);assert.deepEqual(rentalServices([rental,category]),[category]);
 assert.equal(stepsOf([rental,category]).rental,true);assert.equal(stepsOf([{...rental,isActive:false},category]).rental,false);
 assert.equal(stepsOf([rental]).custom,undefined);
 const atom=withRentalAtoms({catalog:[rental,category]}).find(step=>step.code==='03').sections.find(section=>section.code==='03.03').atoms[0];
 assert.equal(atom.key,'rental.requested');assert.equal(atom.name,'Event equipment rental');
});
