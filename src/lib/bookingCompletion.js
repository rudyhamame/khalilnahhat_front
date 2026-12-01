const KEY='echo-booking-completion:v1';
export const completionOwner=user=>String(user?.id||user?._id||user?.username||'');
export function readBookingCompletion(user,draftId,storage=globalThis.sessionStorage){try{const value=JSON.parse(storage?.getItem(KEY)||'null');return value?.owner===completionOwner(user)&&(value.draftId===draftId||draftId===null&&value.receipt)?value:null;}catch{return null;}}
export function storeBookingCompletion(user,draftId,receipt=null,storage=globalThis.sessionStorage){try{storage?.setItem(KEY,JSON.stringify({owner:completionOwner(user),draftId,receipt}));}catch{/* The current handoff still works without optional storage. */}}
export function clearBookingCompletion(storage=globalThis.sessionStorage){try{storage?.removeItem(KEY);}catch{/* Optional storage. */}}
