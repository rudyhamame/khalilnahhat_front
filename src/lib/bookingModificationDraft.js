const clone=value=>structuredClone(value);
export const bookingValueAt=(order,path)=>path.split('.').reduce((node,key)=>node?.[key],order);
export function applyBookingPatches(order,patches){
 const next=clone(order);
 for(const {path,value} of patches){const keys=path.split('.');let target=next;for(const key of keys.slice(0,-1))target=target[key]??={};target[keys.at(-1)]=clone(value);if(path==='equipment')next.rental={...next.rental,requested:value.length>0};}
 return next;
}
const comparable=(path,value)=>path==='equipment'&&Array.isArray(value)?value.map(item=>[item.id,item.quantity]).sort((a,b)=>a[0].localeCompare(b[0])):value;
export function stageBookingPatch(draft,request,path,value){
 const next=draft?{...draft,patches:{...draft.patches}}:{baseOrder:clone(request.order),quoteRevision:request.quoteRevision||0,patches:{}};
 if(JSON.stringify(comparable(path,bookingValueAt(next.baseOrder,path)))===JSON.stringify(comparable(path,value)))delete next.patches[path];
 else next.patches[path]={path,value:clone(value)};
 return Object.keys(next.patches).length?next:null;
}
