import {applyDraftAccountProfile,hasEventDraftContent} from './eventOrderCore.mjs';
const key=(user,draftId)=>`echo-manual-account-import:v1:${user?.id||user?._id||user?.username}:${draftId}`;
export function rememberAccountImport(user,draftId,storage=globalThis.localStorage){try{storage?.setItem(key(user,draftId),'1');}catch{/* The current import still works if browser storage is unavailable. */}}
export function restoreBookingProfile(order,user,draftId,storage=globalThis.localStorage){
 if(!user||!order.accountDetailsImported)return applyDraftAccountProfile(order,user);
 let manual=false;try{manual=storage?.getItem(key(user,draftId))==='1';}catch{/* Old automatic prefills are not consent. */}
 return applyDraftAccountProfile(manual?order:{...order,accountDetailsImported:false},user);
}
// Region defaults are system constraints, not entered answers in an empty cart.
export function bookingReviewOrder(order){
 if(hasEventDraftContent(order))return order;
 return {...order,event:{...order.event,venue:{...order.event?.venue,country:null,province:null}}};
}
