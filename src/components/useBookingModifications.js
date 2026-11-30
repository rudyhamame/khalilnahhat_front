import {useEffect,useRef,useState} from 'react';
import {applyBookingPatches,stageBookingPatch} from '../lib/bookingModificationDraft';
import {confirmBookingChange} from '../lib/confirmBookingChange';

export default function useBookingModifications(request,onQuoteAction,{admin=false,token,ar=false}={}){
 const [drafts,setDrafts]=useState({}),registry=useRef({}),[busy,setBusy]=useState(false),lock=useRef(false),[error,setError]=useState('');
 const pending=request&&drafts[request.id],count=pending?Object.keys(pending.patches).length:0;
 const setDraft=(id,draft)=>{const next={...registry.current};if(draft)next[id]=draft;else delete next[id];registry.current=next;setDrafts(next);};
 useEffect(()=>{setError('');},[request?.id]);
 useEffect(()=>{
  if(!Object.keys(drafts).length)return;
  const leave=event=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave);
 },[drafts]);
 const onSave=async(path,value,_acknowledge,place)=>{
  if(lock.current)throw new Error(ar?'جارٍ تحديث الحجز':'The booking is being updated.');
  if(!request?.order)throw new Error('Booking not found.');
  setDraft(request.id,stageBookingPatch(registry.current[request.id],request,path,value,place));setError('');
  return {staged:true};
 };
 const submit=async()=>{
  const draft=request&&registry.current[request.id];if(!draft||lock.current)return;
  const final=applyBookingPatches(draft.baseOrder,Object.values(draft.patches));
  // A booking must keep at least one service; turning rental off also removes its equipment, so say so first.
  if(final.music?.djRequested!==true&&final.music?.mcRequested!==true&&final.rental?.requested!==true&&!final.equipment?.length){setError(ar?'اختر خدمة واحدة على الأقل: دي جي، تقديم، أو تأجير معدات.':'Keep at least one service: DJ, MC hosting or Equipment rental.');return;}
  if(draft.baseOrder?.equipment?.length&&!final.equipment?.length&&!await confirmBookingChange(ar?'ستُزال المعدات المختارة وخدمات التأجير من حجزك. هل تريد المتابعة؟':'Your selected equipment and rental services will be removed from this booking. Continue?',{ar}))return;
  lock.current=true;setBusy(true);setError('');
  const body={patches:Object.values(draft.patches),quoteRevision:draft.quoteRevision};
  try{
   try{await onQuoteAction(request.id,admin?'admin-order-edit':'order-edit',body);}
   catch(e){if(e.payload?.code!=='RESET_REQUIRED')throw e;if(!await confirmBookingChange(e.message,{ar}))return;await onQuoteAction(request.id,admin?'admin-order-edit':'order-edit',{...body,acknowledgeReset:true});}
   setDraft(request.id,null);
  }catch(e){setError(e.message|| (ar?'تعذر تحديث الحجز':'Could not update the booking. Your pending changes are still here.'));}
  finally{lock.current=false;setBusy(false);}
 };
 return {order:pending?applyBookingPatches(pending.baseOrder,Object.values(pending.patches)):request?.order,edit:{token,onSave,staged:true,disabled:busy},count,busy,error,submit,discard:()=>{if(lock.current||!request)return;setDraft(request.id,null);setError('');}};
}
