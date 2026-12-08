import {normalizeEventOrder} from './eventOrderCore.mjs';
const KEY='echo-booking-submit-intent:v1',MAX_AGE=15*60*1000;
const storageOf=storage=>storage||globalThis.sessionStorage;
const stable=value=>{
 // Account draft reads renew private media links. Their access expiry and
 // signature can change without changing the file the visitor reviewed.
 if(typeof value==='string'&&value.includes('/khalil-media/')){
  try{const url=new URL(value);url.searchParams.delete('expires');url.searchParams.delete('signature');return url.href;}catch{/* Keep non-URL text unchanged. */}
 }
 return Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
};
const signature=order=>{
 const {event,music,rental,equipment,services,additional,references}=normalizeEventOrder(order);
 // Catalogue hydration adds display labels and section numbers to service
 // choices. Only the client's decisions and details identify the reviewed draft.
 const choices=Object.fromEntries(Object.entries(music.serviceChoices||{}).flatMap(([id,row])=>{
  const choice={...(typeof row.requested==='boolean'?{requested:row.requested}:{}),...(typeof row.details==='string'&&row.details.trim()?{details:row.details}:{})};
  return Object.keys(choice).length?[[id,choice]]:[];
 }));
 return JSON.stringify(stable({event,music:{...music,serviceChoices:choices},rental,equipment,services,additional,references}));
};
export function clearBookingSubmitIntent(storage){try{storageOf(storage)?.removeItem(KEY);}catch{/* No stored intent means no automatic submission. */}}
export function beginBookingSubmitIntent(order,{storage,now=Date.now()}={}){try{storageOf(storage)?.setItem(KEY,JSON.stringify({at:now,email:String(order.customer?.email||'').trim().toLowerCase(),signature:signature(order)}));}catch{/* Booking review remains available if storage is blocked. */}}
export function hasBookingSubmitIntent({order,email,storage,now=Date.now()}={}){
 try{const saved=JSON.parse(storageOf(storage)?.getItem(KEY)||'null');return Boolean(saved&&Number.isFinite(saved.at)&&now>=saved.at&&now-saved.at<MAX_AGE&&saved.email&&(!email||saved.email===String(email).trim().toLowerCase())&&(!order||saved.signature===signature(order)));}catch{return false;}
}
export function consumeBookingSubmitIntent(options={}){const valid=hasBookingSubmitIntent(options);if(valid)clearBookingSubmitIntent(options.storage);return valid;}
