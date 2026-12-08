import {bookingFieldValue} from './bookingPresentation.js';
import {getPath,isAnswered,fieldName} from './eventOrderCore.mjs';
import {bookingSections} from './bookingSections.js';
import {goalFields,goalProgress,goalValue,ownTypeApplies} from './bookingGoals.js';
import {ATOM_KEYS} from './eventPageModel.js';
import {treeAtomProgress} from './treeAtoms.js';
import {rentalEquipmentCode,fieldCode} from './bookingAtoms.mjs';

// Review lines follow the booking contract order (its codes 01.01.01 → 04.03.01); the rental tree sits where the `equipment` atom is.
// Rental atoms follow their codes: the question, setup notes, then equipment categories and items.
const atomRank=key=>{if(key.startsWith('music.serviceChoices.'))return ATOM_KEYS.indexOf('event.setup.requirements')+1+Number(fieldCode(key).split('.')[1]||99)/100;const i=key.startsWith('service:')||key==='equipment'?ATOM_KEYS.indexOf('event.setup.requirements')+.5:ATOM_KEYS.indexOf(key);return i<0?1e6:i;};

export const draftValue=(order,key)=>key==='services'?(order.services||[]).filter(id=>id!=='dj'):getPath(order,key);
// Short "label: value" lines shown for a section in the live summary (answered fields first, then what is still missing).
// While the service catalog is still loading, the Rental section shows one "Loading" row instead of flat fields that become a tree a moment later.
// What is in stock for an equipment row of the review: the count, "Out of stock", or "On request" when the catalog has no count.
export function stockLabel(item,ar=false){
 const tr=(en,arabic)=>ar?arabic:en;
 if(item?.availabilityStatus==='unavailable')return tr('Out of stock','غير متوفر');
 if(Number.isSafeInteger(item?.availableQuantity)&&item.availableQuantity>=0&&item.availabilityStatus==='available')return String(item.availableQuantity);
 return tr('On request','حسب الطلب');
}
// everyAtom: the dashboards list every data atom of the contract, answered or not, whatever its gate (the Booking page itself only lists the ones that apply).
export function sectionLines(order,goal,ar,rentals=[],catalogLoading=false,{everyAtom=false}={}){
 const progress=goalProgress(order,goal),tr=(en,arabic)=>ar?arabic:en;
 const rentalVisible=order.rental?.requested!==false;
 const tree=goal.id==='music'&&rentals.length>0&&rentalVisible,loading=goal.id==='music'&&catalogLoading&&!rentals.length&&rentalVisible;
 // Rental equipment is listed as a tree: every equipment category with all of its equipment under it.
 const inTree=new Set(treeAtomProgress(order).map(atom=>atom.key)),all=goalFields(goal).filter(field=>!field.gate||getPath(order,field.gate)!==false).filter(field=>everyAtom?Boolean(fieldCode(field.key)):inTree.has(field.key)&&ownTypeApplies(order,field.key)&&(!field.gate||getPath(order,field.gate)===true)); // services is internal logic, not a booking atom: DJ and MC have their own lines
 // Every field of the section is listed with its value; fields not answered yet read "Not set yet".
 const lines=all.filter(field=>field.key!=='event.setup.requirements'||order.rental?.requested!==false).filter(field=>everyAtom||field.key!=='event.setup.requirements'||order.rental?.requested===true||isAnswered(getPath(order,field.key))).map(field=>({key:field.key,...(field.key==='event.setup.requirements'?{group:0}:{}),reviewValue:draftValue(order,field.key),label:(fieldName(field.key,ar)||(ar?field.ar||field.label:field.label)).replace(/\s*[(（](?:optional|only if|اختياري)[^)）]*[)）]/i,''),value:bookingFieldValue(order,field.key,ar,draftValue(order,field.key)),...(field.key.startsWith('music.')||field.key.startsWith('references.')?{rawValue:draftValue(order,field.key)}:{}),empty:!isAnswered(draftValue(order,field.key)),required:progress.missing.some(item=>item.key===field.key)}));
 // Submitted snapshots retain independent service answers after unpublishing or deleting a service.
 if(goal.id==='music'){
  const saved={...(order.music?.serviceChoices||{})};
  for(const id of order.music?.additionalServices||[])if(!saved[id])saved[id]={requested:true};
  for(const [id,choice] of Object.entries(saved)){
   const key=`music.serviceChoices.${id}.requested`,section=choice.section||fieldCode(key).split('.').slice(0,2).join('.')||`03.${String(4+Object.keys(saved).indexOf(id)).padStart(2,'0')}`;
   if(!lines.some(line=>line.key===key)&&(everyAtom||choice.requested!=null))lines.push({key,code:section+'.01',label:(ar&&choice.nameAr)||choice.name||fieldName(key,ar)||id,reviewValue:choice.requested,value:goalValue(choice.requested,ar),empty:choice.requested==null,required:false});
   if(choice.requested===true&&choice.details&&!lines.some(line=>line.key===`music.serviceChoices.${id}.details`))lines.push({key:`music.serviceChoices.${id}.details`,code:section+'.02',label:ar?`تفاصيل ${choice.nameAr||choice.name||id}`:`${choice.name||id} details`,reviewValue:choice.details,value:choice.details,empty:false,required:false});
  }
 }
 if(loading)lines.push({key:'services',label:ar?'خدمات التأجير':'Rental services',value:ar?'جارٍ التحميل…':'Loading…',empty:true,required:false,group:2});
 if(tree&&(everyAtom||order.rental?.requested===true||order.equipment?.length)){
  const needs=progress.missing.some(item=>item.key==='services'),name=item=>ar?item.nameAr||item.name:item.name;
  // Codes match the Booking page cards: every equipment item is an atom of the rental section: 03.03.03, 03.03.04… in category order (MC is a real service, not a category).
  // MC hosting is a real service of Step 3 (music.mcRequested has its own line there), so it is not part of the rental tree.
  const categories=bookingSections(order,rentals).rentals.filter(service=>service.id!=='mc'&&service.selectionField!=='music.mcRequested');const listed=new Set(),codes=new Map();
  const codeOf=id=>{if(!codes.has(id))codes.set(id,rentalEquipmentCode(codes.size));return codes.get(id);};
 for(const service of categories){
   const group=service.on?0:needs?1:2;
  service.equipment.forEach(item=>listed.add(item.id));
   lines.push({key:`service:${service.id}`,category:true,reviewValue:service.on,reviewPath:service.selectionField||'services',label:name(service),value:service.on?tr('Added','مضاف'):goalValue(null,ar),empty:!service.on,required:false,group,items:service.equipment.map(item=>({key:`equipment:${service.id}:${item.id}`,equipmentId:item.id,code:codeOf(item.id),reviewValue:item.quantity||null,reviewPath:'equipment',label:name(item),value:item.quantity?`× ${item.quantity}`:'—',stock:stockLabel(item,ar),empty:!item.quantity}))});
  }
 const missing=(order.equipment||[]).filter(item=>!listed.has(item.id));
 if(missing.length)lines.push({key:'service:unavailable',category:true,label:tr('Equipment to resolve','معدات تحتاج مراجعة'),empty:false,items:missing.map(item=>({key:`equipment:unavailable:${item.id}`,equipmentId:item.id,reviewPath:'equipment',reviewValue:item.quantity,label:item.name||item.id,value:`× ${item.quantity}`,stock:tr('Unavailable','غير متوفر'),empty:false}))});
 }else if(goal.id==='music'&&rentalVisible&&order.equipment?.length)lines.push({key:'equipment',reviewValue:order.equipment,reviewPath:'equipment',label:ar?'المعدات':'Equipment',value:bookingFieldValue(order,'equipment',ar)});
 return {progress,lines:lines.map((line,index)=>({line,index})).sort((a,b)=>atomRank(a.line.key)-atomRank(b.line.key)||a.index-b.index).map(row=>row.line)};
}

// A submitted brief is immutable: only captured values, independent of today's
// catalog, stock, newly required fields or unselected services.
export function submittedSectionLines(order,goal,ar=false,rentals=[],loading=false){
 // Every equipment category and item of the catalogue is listed with its atom code; the submitted ones carry their quantity.
 const {progress,lines}=sectionLines(order,goal,ar,rentals,loading,{everyAtom:true});
 return {progress:{...progress,missing:[]},lines:lines.map(line=>({...line,required:false,group:0,...(line.empty||line.value==null||line.value===''?{value:ar?'غير مُدخل':'Not provided',empty:true}:{})}))};
}
