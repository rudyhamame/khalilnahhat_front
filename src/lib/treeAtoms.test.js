import test from 'node:test';
import assert from 'node:assert/strict';
import {treeAtomProgress,DEFAULTED_ATOMS} from './treeAtoms.js';
import {createEventOrder} from './eventOrderCore.mjs';
import {withRentalAtoms} from '../echo/docs/bookingAtomTree.js';

test('footer counts every tree atom, including defaults, gated fields and unselected equipment',()=>{
 const data={catalog:[{id:'sound',kind:'service',name:'Sound',isActive:true}],equipment:[
  {id:'speaker',name:'Speaker',equipmentCategoryId:'sound'},
  {id:'mic',name:'Microphone',equipmentCategoryId:'sound'},
 ]};
 const order=createEventOrder();
 order.event.type='wedding';
 order.event.venue.province='Ontario';
 order.event.venue.country='Canada';
 order.music.djRequested=false;
 order.music.mcRequested=false;
 order.rental.requested=false;
 const expected=withRentalAtoms(data).flatMap(step=>step.sections.flatMap(section=>section.atoms.map(atom=>atom.key))).sort();
 const atoms=treeAtomProgress(order,data,{everyAtom:true});
 assert.deepEqual(atoms.map(atom=>atom.key).sort(),expected);
 for(const key of DEFAULTED_ATOMS)assert.equal(atoms.find(atom=>atom.key===key).done,true,key);
 assert.ok(atoms.some(atom=>atom.key==='event.title'));
 assert.ok(atoms.some(atom=>atom.key==='equipment:sound:mic'&&!atom.done));
 assert.ok(treeAtomProgress(order,data).length<atoms.length,'normal question selection still respects gates');
 const doneBefore=atoms.filter(atom=>atom.done).length;
 order.equipment=[{id:'speaker',quantity:1}];
 const updated=treeAtomProgress(order,data,{everyAtom:true});
 assert.equal(updated.length,expected.length);
 assert.equal(updated.filter(atom=>atom.done).length,doneBefore+1);
 assert.equal(updated.find(atom=>atom.key==='equipment:sound:speaker').done,true);
 assert.equal([1,2,3,4].reduce((sum,step)=>sum+updated.filter(atom=>atom.step===step).length,0),updated.length);
});
