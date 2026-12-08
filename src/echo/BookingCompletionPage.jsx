import {useCallback,useEffect,useState} from 'react';
import {Check,LoaderCircle} from 'lucide-react';
import {useEventOrder} from './eventOrderContext';
import {beginBookingSubmitIntent,consumeBookingSubmitIntent,clearBookingSubmitIntent,hasBookingSubmitIntent} from '../lib/bookingSubmitIntent.mjs';
import {readBookingCompletion,storeBookingCompletion,clearBookingCompletion} from '../lib/bookingCompletion';
import {hasEventDraftContent} from '../lib/eventOrderCore.mjs';
import QuotePage from './QuotePage';
import './bookingCompletionPage.css';

export default function BookingCompletionPage({lang}){
 const ctx=useEventOrder(),ar=lang.lang==='ar',tr=(en,arabic)=>ar?arabic:en;
 const [authorized,setAuthorized]=useState(false),[handoffError,setHandoffError]=useState(''),[stage,setStage]=useState('saving');
 const [handoffAttempt,setHandoffAttempt]=useState(0);
 const hasDraft=Boolean(ctx.active&&hasEventDraftContent(ctx.getOrder()));
 const missingDraft=!authorized&&ctx.cloudReady&&!hasDraft&&!ctx.recoverableGuest&&!ctx.recoverableAccount;
 useEffect(()=>{
  if(authorized||!ctx.user||!ctx.isSessionReady||!ctx.cloudReady||ctx.pendingRequestLoading)return;
  const received=readBookingCompletion(ctx.user,null);
  if(received&&!hasBookingSubmitIntent({email:ctx.user.email})){window.location.replace('/dashboard/bookings');return;}
  const previous=readBookingCompletion(ctx.user,ctx.draftId);
  if(previous?.receipt){window.location.replace('/dashboard/bookings');return;}
  if(missingDraft||ctx.recoverableAccount)return;
  if(previous||consumeBookingSubmitIntent({order:ctx.getOrder(),email:ctx.user.email})){
   storeBookingCompletion(ctx.user,ctx.draftId);setAuthorized(true);setHandoffError('');
  }else setHandoffError(tr('We could not confirm the booking handoff. Your saved draft is available to review.','تعذر تأكيد متابعة الحجز. مسودتك المحفوظة متاحة للمراجعة.'));
 },[authorized,ctx.user,ctx.isSessionReady,ctx.cloudReady,ctx.pendingRequestLoading,ctx.draftId,handoffAttempt,missingDraft,ctx.recoverableAccount]); // eslint-disable-line react-hooks/exhaustive-deps
 const received=useCallback(receipt=>{storeBookingCompletion(ctx.user,ctx.draftId,receipt);},[ctx.user,ctx.draftId]);
 const edit=()=>{clearBookingCompletion();clearBookingSubmitIntent();window.location.assign('/echo-ai');};
 const retry=()=>{
  if(!ctx.user){window.location.assign('/login?bookingReturn=1');return;}
  if(loadError){ctx.retrySync();return;}
  if(ctx.recoverableAccount){ctx.restoreAccountDraft();return;}
  if(ctx.recoverableGuest){ctx.recoverGuestDraft();return;}
  if(handoffError&&ctx.cloudReady){
   // Retry is a new explicit submission request for the loaded account draft.
   // Reloading alone cannot recreate an expired or missing handoff permission.
   beginBookingSubmitIntent({...ctx.getOrder(),customer:{...ctx.getOrder().customer,email:ctx.user.email}});
   setHandoffAttempt(value=>value+1);
   return;
  }
  ctx.retrySync();
 };
 const loadError=ctx.saveState==='load-failed'||ctx.saveState==='conflict',error=ctx.isSessionReady&&!ctx.user?tr('Sign in to continue completing your booking.','سجّل الدخول لإكمال حجزك.'):loadError?tr('We could not load or save your booking to your account. Please retry.','تعذر تحميل الحجز أو حفظه في حسابك. يرجى إعادة المحاولة.'):ctx.recoverableAccount?tr('Your account has no saved draft, but this browser has a backup. Restore it to continue.','لا توجد مسودة محفوظة في حسابك، لكن توجد نسخة احتياطية في هذا المتصفح. استعدها للمتابعة.'):missingDraft?tr('We could not find saved booking details to submit. Return to Booking review to check or enter your details.','لم نعثر على تفاصيل حجز محفوظة لإرسالها. ارجع إلى مراجعة الحجز للتحقق من تفاصيلك أو إدخالها.'):handoffError;
 const accountReady=Boolean(ctx.user&&ctx.isSessionReady),saved=ctx.cloudReady&&hasDraft&&ctx.saveState==='account-saved';
 return <section className="booking-completion" dir={ar?'rtl':'ltr'} aria-labelledby="booking-completion-title">
  <div className="booking-completion-card">
   <span className="booking-completion-brand">ECHO / {tr('YOUR BOOKING','حجزك')}</span>
   <h1 id="booking-completion-title">{tr('Completing your booking…','جارٍ إكمال حجزك…')}</h1>
   <p>{tr('Keep this page open. We’ll take you to your bookings once your request is received.','أبقِ هذه الصفحة مفتوحة. سننقلك إلى حجوزاتك بعد استلام طلبك.')}</p>
   <ol className="booking-completion-steps" aria-label={tr('Booking progress','تقدم الحجز')}>
    {[[accountReady,tr('Account ready','الحساب جاهز')],[saved,tr('Booking saved','تم حفظ الحجز')],[stage==='received',tr('Booking submitted','تم إرسال الحجز')]].map(([done,label],index)=><li key={index} data-done={done||undefined}><span aria-hidden="true">{done?<Check size={17}/>:index+1}</span>{label}</li>)}
   </ol>
   {error?<div className="booking-completion-error"><p role="alert">{error}</p><div className="booking-auto-send-actions">{(!missingDraft||loadError||!ctx.user)&&<button className="echo-btn" disabled={ctx.restoringAccount} onClick={retry}>{ctx.recoverableAccount?ctx.restoringAccount?tr('Restoring…','جارٍ الاستعادة…'):tr('Restore browser draft','استعادة مسودة المتصفح'):tr('Retry','إعادة المحاولة')}</button>}<button className="echo-btn booking-auto-send-secondary" onClick={edit}>{tr('Edit booking','تعديل الحجز')}</button></div></div>:authorized?<QuotePage lang={lang} user={ctx.user} isSessionReady={ctx.isSessionReady} onCreateServiceRequest={ctx.onCreateServiceRequest} autoSubmit atomsConfirmed completion onBookingReceived={received} onSubmissionStateChange={setStage} onOpenSmartCart={edit}/>:<div className="booking-completion-wait" role="status"><LoaderCircle size={24} aria-hidden="true"/><span>{accountReady?tr('Saving your booking…','جارٍ حفظ حجزك…'):tr('Confirming your account…','جارٍ تأكيد حسابك…')}</span></div>}
  </div>
 </section>;
}
