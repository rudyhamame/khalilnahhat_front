import test from 'node:test';
import assert from 'node:assert/strict';
import {isServiceOffering,customServiceOfferings,serviceOfferingAtom} from './serviceOfferings.js';
import {stepsOf,setTreeData,setTreeSteps} from './treeCore.js';
import {rentalServices} from './numberedRentalCatalog.js';
import {withRentalAtoms} from '../echo/docs/bookingAtomTree.js';
import {applyBookingRules,createEventOrder,normalizeEventOrder,validateEventOrder,validValue,fields} from './eventOrderCore.mjs';
import {fieldCode} from './bookingAtoms.mjs';
import {treeAtomProgress} from './treeAtoms.js';
import {bookingFieldValue} from './bookingPresentation.js';
import {hasBookingServices} from './bookingFlow.mjs';
const offering={id:'photo-booth',kind:'service',serviceType:'offering',name:'Photo booth',nameAr:'كشك تصوير',isActive:true};
const category={id:'sound',kind:'service',name:'Sound',isActive:true};
test('service offerings mount Echo services without becoming rental categories',()=>{
 assert.ok(isServiceOffering({id:'dj',kind:'service'}));assert.ok(!isServiceOffering(category));
 assert.deepEqual(customServiceOfferings([category,offering,{...offering,id:'hidden',isActive:false}]),[offering]);
 assert.equal(stepsOf([offering]).rental,false);assert.equal(stepsOf([offering]).custom,true);assert.equal(hasBookingServices(stepsOf([offering])),true);
 assert.deepEqual(rentalServices([category,offering]),[category]);
 assert.equal(serviceOfferingAtom('dj'),'music.djRequested');assert.equal(serviceOfferingAtom('mc'),'music.mcRequested');assert.equal(serviceOfferingAtom(offering.id),'music.additionalServices');
});
test('catalogue choices, atom rules, saved order and review read the same service selection',()=>{
 const key='music.additionalServices',catalog=[offering,category],field=fields.find(row=>row.key===key),order=createEventOrder();
 order.music.additionalServices=[offering.id];setTreeData({catalog,equipment:[]});setTreeSteps(stepsOf(catalog));
 try{
  const atom=withRentalAtoms({catalog}).find(step=>step.code==='03').sections.find(section=>section.code==='03.05').atoms[0];
  assert.equal(atom.key,key);assert.equal(fieldCode(key),'03.05.01');assert.deepEqual(atom.choices,[{value:'photo-booth',label:'Photo booth'}]);
  assert.deepEqual(normalizeEventOrder(order).music.additionalServices,['photo-booth']);assert.deepEqual(validateEventOrder(order),[]);
  assert.equal(bookingFieldValue(order,key,false),'Photo booth');assert.equal(bookingFieldValue(order,key,true),'كشك تصوير');
  applyBookingRules({[key]:{required:true}});assert.equal(treeAtomProgress(order).find(atom=>atom.key===key).required,true);assert.equal(treeAtomProgress(order).find(atom=>atom.key===key).done,true);
  order.music.additionalServices=[];assert.equal(treeAtomProgress(order).find(atom=>atom.key===key).done,false);
  setTreeSteps(stepsOf([]));assert.ok(!treeAtomProgress(order).some(atom=>atom.key===key),'Unpublished service branches are unmounted');
  assert.equal(validValue(field,['<script>']),false);assert.equal(validValue(field,['photo-booth','photo-booth']),false);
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
