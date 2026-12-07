import {BOOKING_TREE_STEPS,BOOKING_ATOM_SECTIONS,bookingAtom,bookingAtomInputProps,fieldCode} from '../../lib/bookingAtoms.mjs';
import {customServiceOfferings} from '../../lib/serviceOfferings.js';
import {numberedRentalCatalog,rentalEquipmentCodes} from '../../lib/numberedRentalCatalog.js';
import {fieldName,optionName,isAiEditableField} from '../../lib/eventOrderCore.mjs';

export const bookingAtomTreeRoute='/admin/echo?tab=data-atom-tree';
export function atomTreeEntry(field){
 const input=field.key==='equipment'?{}:bookingAtomInputProps(field.key);
 return {...field,code:fieldCode(field.key),name:fieldName(field.key),aiEditable:isAiEditableField(field.key),input,choices:field.options?.map(value=>({value,label:optionName(field.key,value)}))||[]};
}
export const bookingAtomTree=BOOKING_TREE_STEPS.map(({id,code,title})=>{
 return {id,code,title,sections:BOOKING_ATOM_SECTIONS.filter(section=>section.code.startsWith(code+'.')).map(section=>({code:section.code,title:section.title,atoms:section.keys.map(key=>atomTreeEntry(bookingAtom(key)))}))};
});
// Search keeps the parent branches of every matching atom visible.
// Every catalogue category (MC is a real service) and every equipment item of it is an atom of Step 3, all in section 03.03 (03.03.03, 03.03.04 ...)
export function withRentalAtoms({catalog=[],equipment=[]}={}){
 const categories=numberedRentalCatalog(catalog,equipment).filter(service=>service.selectionField!=='music.mcRequested'),codes=rentalEquipmentCodes(catalog,equipment);
 const atoms=categories.flatMap(service=>service.equipment.map(item=>({service,item}))).filter(({item},index,all)=>all.findIndex(row=>row.item.id===item.id)===index).map(({service,item})=>({key:`equipment:${service.id}:${item.id}`,code:codes.get(item.id),name:item.name,type:'number',required:false,aiEditable:false,input:{min:0,max:item.availableQuantity},choices:[]}));
 // Every equipment item joins the rental section (03.03) after its question 03.03.01 and setup notes 03.03.02.
 const namedTree=bookingAtomTree.map(step=>({...step,sections:step.sections.map(section=>({...section,atoms:section.atoms.map(atom=>{const id=atom.key==='music.djRequested'?'dj':atom.key==='music.mcRequested'?'mc':atom.key==='rental.requested'?'rental':null,row=id&&catalog.find(row=>row.kind==='service'&&row.id===id);return row?{...atom,name:row.name}:atom;})}))}));
 return namedTree.map(step=>step.code==='03'?{...step,sections:step.sections.map(section=>section.code==='03.03'?{...section,atoms:[...section.atoms,...atoms]}:section.code==='03.05'?{...section,atoms:section.atoms.map(atom=>({...atom,catalogChoices:true,choices:customServiceOfferings(catalog).map(row=>({value:row.id,label:row.name}))}))}:section)}:step);
}
export function filterAtomTree(query,tree=bookingAtomTree){
 const needle=query.trim().toLowerCase();
 const matches=(atom,parents='')=>!needle||[parents,atom.code,atom.key,atom.name,atom.shortAr,atom.label,atom.type,atom.gate,...atom.choices.flatMap(choice=>[choice.label,choice.value])].join(' ').toLowerCase().includes(needle);
 return {steps:tree.map(step=>({...step,sections:step.sections.map(section=>({...section,atoms:section.atoms.filter(atom=>matches(atom,`${step.code} ${step.title} ${section.code} ${section.title}`))})).filter(section=>section.atoms.length)})).filter(step=>step.sections.length)};
}
