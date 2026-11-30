import {contract,applyAccountProfile,validateEventOrder,orderToLegacy} from './eventOrderCore.mjs';
import {isPending,withoutPending,uploadStaged,unstageFile} from './pendingFiles.js';
import {buildQuoteItems} from './bookingQuoteItems.js';
import {getBookingSubmissionIdentity,bookingSubmissionReceipt,loadBookingSubmissionIdentity,storeBookingSubmissionIdentity} from '../echo/bookingSubmission.js';
import {apiRequest} from './api.js';

export function bookingServerCompatible(version){return version?.canonicalOrder===true&&version.schemaVersion===contract.version&&version.idempotentSubmission===true&&version.draftConversation===true&&version.conversationReceipt===true;}
export function bookingSubmissionPayload(order,{draftId,conversation,serviceNames={},voucher}={}){
 const cart=Object.fromEntries((order.equipment||[]).map(item=>[item.id,item]));
 return {draftId,...(conversation?.messageIds?{conversationMessageIds:conversation.messageIds}:{}),order,event:orderToLegacy(order),items:buildQuoteItems(cart,order.services,serviceNames,order.event.name||order.event.type),...(voucher?{voucherCode:voucher.code}:{})};
}
const failure=(message,code,issues=[])=>Object.assign(new Error(message),{code,issues});
// One transaction for manual submission and the reviewed Echo AI smart cart.
// Only a durable server receipt may retire a draft or its local attachments.
export async function submitBooking({draft,user,serviceNames,voucher,storageKey,identity,onIdentity=()=>{},createRequest,tr=(en)=>en},{request=apiRequest,upload=uploadStaged,unstage=unstageFile}={}){
 const conversation=await draft.flushConversation?.();
 if(!draft.getOrder().accountDetailsImported)await draft.importAccountDetails?.();
 let order=applyAccountProfile(draft.getOrder(),user);
 const validate=input=>{
  const issues=validateEventOrder(input,{submission:true});
  if(issues.length)throw failure(tr('Complete or correct: ','أكمل أو صحح: ')+issues.map(path=>contract.sections.flatMap(section=>section.fields).find(field=>field.key===path)?.label||path).join(', '),'BOOKING_DETAILS_REQUIRED',issues);
 };
 validate(withoutPending(order));
 let compatible=false;try{compatible=bookingServerCompatible(await request('/service-requests/order-contract'));}catch{/* An old/unavailable server must not discard the canonical order. */}
 if(!compatible)throw failure(tr('The booking server needs the event-order update before this request can be submitted. Nothing was submitted.','يحتاج خادم الحجز إلى تحديث طلبات الفعاليات الجديدة قبل الإرسال. لم يُرسل شيء.'),'BOOKING_SERVER_INCOMPATIBLE');
 const staged=[];
 for(const [field,kind]of [['photos','photo'],['files','file']]){
  const items=order.references?.[field]||[];
  if(!items.some(isPending))continue;
  const uploaded=await upload(items,kind,draft.token);staged.push(...items.filter(isPending));
  order={...order,references:{...order.references,[field]:uploaded}};
  draft.setField('references.'+field,uploaded);
 }
 validate(order);
 const payload=bookingSubmissionPayload(order,{draftId:draft.draftId,conversation,serviceNames,voucher});
 const nextIdentity=getBookingSubmissionIdentity(payload,identity||loadBookingSubmissionIdentity(storageKey));
 onIdentity(nextIdentity);storeBookingSubmissionIdentity(storageKey,nextIdentity);
 if(await draft.save(order)!==true)throw failure(tr('Your draft could not be saved. Please retry before submitting.','تعذر حفظ المسودة. يرجى إعادة المحاولة قبل الإرسال.'),'BOOKING_DRAFT_NOT_SAVED');
 const result=await createRequest({...payload,clientSubmissionId:nextIdentity.id});
 const receipt=bookingSubmissionReceipt(result);
 if(!receipt)throw failure(tr('The server did not return a booking reference. Check Client Workspace before retrying. Your form is still here.','لم يُرجع الخادم رقم الطلب. تحقق من مساحة العميل قبل المحاولة مجدداً. بقي النموذج هنا.'),'BOOKING_RECEIPT_MISSING');
 storeBookingSubmissionIdentity(storageKey,null);
 // Cleanup errors cannot turn an already received booking into a failed send.
 const cleanupErrors=[];
 for(const item of staged)try{await unstage(item.sha256);}catch(error){cleanupErrors.push(error);}
 let retired=false;try{retired=await draft.finish(receipt,result.item)===true;}catch(error){cleanupErrors.push(error);}
 return {receipt,item:result.item,retired,cleanupErrors};
}
