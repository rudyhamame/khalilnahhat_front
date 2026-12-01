import {aiFields,isLockedField,isAiEditableField,futureEventPatch,decodePatchValue,validValue,applyOrderPatch,getPath,updateOrderField,formatPostalCode} from './eventOrderCore.mjs';
import {resolveDraftEquipment} from './draftEquipment.js';
import {reconcileEquipmentServices} from './rentalCatalog.js';

export function sameDraftValue(path,left,right){
 const value=rows=>(rows||[]).map(({id,quantity})=>({id,quantity}));
 return JSON.stringify(path==='equipment'?value(left):left)===JSON.stringify(path==='equipment'?value(right):right);
}

// A reply is based on an earlier order. Keep newer edits, including linked fields
// such as venue metadata, the schedule, and service/equipment decisions.
// A reply belongs to the snapshot it was requested against. Keep newer cart edits,
// including related venue, schedule and service fields, when that reply arrives.
export function protectDraftPatch(base,current,patch){
 if(!base||!current)return {patch,conflicts:[],changed:false};
 const changed=aiFields.filter(field=>!sameDraftValue(field.key,getPath(base,field.key),getPath(current,field.key))).map(field=>field.key);
 const group=path=>path.startsWith('event.venue.')?'venue':['event.date','event.startTime','event.endTime'].includes(path)?'schedule':['services','equipment','rental.requested','music.djRequested','music.mcRequested'].includes(path)?'services':path;
 const conflicts=patch.filter(change=>changed.some(path=>group(path)===group(change.path)));
 return {patch:patch.filter(change=>!conflicts.includes(change)),conflicts:conflicts.map(change=>change.path),changed:changed.length>0};
}

// Manual controls and both AI transports commit through the same canonical order.
// The returned order is the exact snapshot to persist, without waiting for a render.
export function prepareBookingDraftEdit(order,patch,{catalog=[],equipment=[],source='ai',now=new Date()}={}){
 const rejectedFields=[],values=new Map();
 for(const change of Array.isArray(patch)?patch:[]){
  const field=aiFields.find(field=>field.key===change?.path);
  const raw=field?decodePatchValue(field,change.value):undefined;
  const value=field?.key==='event.venue.postalCode'?formatPostalCode(raw):field?.key==='additional.voucherCode'&&typeof raw==='string'?raw.trim().toUpperCase():raw;
  if(!field||isLockedField(field.key)||(source==='ai'&&!isAiEditableField(field.key))||!validValue(field,value)){rejectedFields.push(String(change?.path||'unknown'));continue;}
  if(field.key==='equipment'){
   try{resolveDraftEquipment(value,equipment,{previous:source==='manual'?order.equipment||[]:[]});}catch{rejectedFields.push(field.key);continue;}
  }
  values.set(field.key,value);
 }
 const proposed=[...values].map(([path,value])=>({path,value}));
 const schedule=source==='ai'?futureEventPatch(order,proposed,{now}):{patch:proposed,rejectedFields:[]};
 rejectedFields.push(...schedule.rejectedFields);
 const accepted=schedule.patch;
 let next=source==='ai'?applyOrderPatch(order,accepted,{now}):accepted.reduce((current,change)=>change.path==='equipment'?applyOrderPatch(current,[change]):updateOrderField(current,change.path,change.value),order);
 const equipmentChanged=values.has('equipment');
 if(equipmentChanged||values.has('services')){
  const asCart=rows=>Object.fromEntries((rows||[]).map(row=>[row.id,row]));
  const services=reconcileEquipmentServices(next.services||[],asCart(order.equipment),asCart(next.equipment),catalog,equipment);
  next=updateOrderField(next,'services',services,{ai:true});
 }
 next={...next,source};
 const updatedFields=accepted.filter(({path,value})=>sameDraftValue(path,getPath(next,path),value)&&!sameDraftValue(path,getPath(order,path),value));
 for(const change of accepted)if(!sameDraftValue(change.path,getPath(next,change.path),change.value))rejectedFields.push(change.path);
 return {...(schedule.reason?{reason:schedule.reason}:{}),order:next,updatedFields,rejectedFields:[...new Set(rejectedFields)],equipmentChanged,draftUpdated:updatedFields.length>0};
}

export function createAiTaskWriter(){
 let chain=Promise.resolve();
 return {
  enqueue(tasks,{isCurrent,commit,record,onError=()=>{}}){
   const operation=chain.catch(()=>{}).then(async()=>{
    if(!isCurrent())return {draftUpdated:false,updatedFields:[],rejectedFields:[],saved:false};
    const changes=tasks.flatMap(task=>task.changes);
    let result;
    try{result=await commit(changes);}catch(error){result={draftUpdated:false,updatedFields:[],rejectedFields:changes.map(change=>change.path),saved:false};onError(error);}
    if(!isCurrent())return {...result,saved:false};
    record(tasks.map(({task,changes})=>({...task,autoConfirmed:true,confirmed:result.saved===true&&changes.every(change=>result.updatedFields.some(field=>field.path===change.path))})));
    return result;
   });
   chain=operation;return operation;
  },
  flush:()=>chain,
 };
}
