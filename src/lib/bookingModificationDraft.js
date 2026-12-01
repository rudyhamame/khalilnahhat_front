const clone=value=>structuredClone(value);
export const bookingValueAt=(order,path)=>path.split('.').reduce((node,key)=>node?.[key],order);
export function applyBookingPatches(order,patches){
 const next=clone(order);
 for(const {path,value,place} of patches){const keys=path.split('.');let target=next;for(const key of keys.slice(0,-1))target=target[key]??={};target[keys.at(-1)]=clone(value);if(path==='music.djRequested'||path==='music.mcRequested'){const id=path==='music.djRequested'?'dj':'mc';next.services=value===true?[...new Set([...(next.services||[]),id])]:(next.services||[]).filter(service=>service!==id);}if(path==='services'){next.music={...next.music,djRequested:(value||[]).includes('dj'),mcRequested:(value||[]).includes('mc')};}if(path==='rental.requested'&&value!==true){next.equipment=[];next.services=(next.services||[]).filter(id=>['dj','mc'].includes(id));}if(path==='equipment')next.rental={...next.rental,requested:value.length>0};if(path==='event.venue.name'&&place){target.addressDetails=null;for(const key of ['address','city','postalCode','country','source','sourceId','sourceAttribution','latitude','longitude'])if(place[key]!==undefined)target[key]=place[key];}}
 return next;
}
const comparable=(path,value)=>path==='equipment'&&Array.isArray(value)?value.map(item=>[item.id,item.quantity]).sort((a,b)=>a[0].localeCompare(b[0])):value;
export function stageBookingPatch(draft,request,path,value,place){
 const next=draft?{...draft,patches:{...draft.patches}}:{baseOrder:clone(request.order),quoteRevision:request.quoteRevision||0,patches:{}};
 if(!place&&JSON.stringify(comparable(path,bookingValueAt(next.baseOrder,path)))===JSON.stringify(comparable(path,value)))delete next.patches[path];
 else next.patches[path]={path,value:clone(value),...(place?{place:clone(place)}:{})};
 return Object.keys(next.patches).length?next:null;
}
