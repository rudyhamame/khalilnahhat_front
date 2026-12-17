import {useEffect,useState} from 'react';
import {apiRequest} from '../lib/api';

export default function SignupVerification({email,ar=false,onVerified,onBack,initialWait=60}){
 const tr=(en,arabic)=>ar?arabic:en;
 const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[wait,setWait]=useState(initialWait),[note,setNote]=useState('');
 useEffect(()=>{if(wait<=0)return;const timer=setTimeout(()=>setWait(value=>value-1),1000);return()=>clearTimeout(timer);},[wait]);
 const verify=async event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');try{const result=await apiRequest('/auth/signup/verify',{method:'POST',body:{email,code}});await onVerified(result);}catch(failure){setError(failure.message);setBusy(false);}};
 const resend=async()=>{if(busy||wait)return;setBusy(true);setError('');setNote('');try{const result=await apiRequest('/auth/signup/resend',{method:'POST',body:{email}});if(result.expired){setError(tr('Your signup details expired. Go back and request a new code.','انتهت صلاحية معلومات التسجيل. ارجع واطلب رمزاً جديداً.'));return;}setWait(Math.max(1,result.retryAfter||60));setNote(tr('A new code has been sent.','أرسلنا رمزاً جديداً.'));}catch(failure){setError(failure.message);}finally{setBusy(false);}};
 return <div className="pc-verification">
  <p>{tr(`Enter the 6-digit code sent to ${email}. Your account is created only after your email is verified.`,`أدخل الرمز المكوّن من ٦ أرقام الذي أرسلناه إلى ${email}. يُنشأ حسابك بعد تأكيد البريد الإلكتروني فقط.`)}</p>
  <form onSubmit={verify} aria-busy={busy}>
   <label>{tr('Email verification code','رمز تأكيد البريد الإلكتروني')}<input name="verificationCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} disabled={busy}/></label>
   {error&&<p className="pc-error" role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
   <button className="pc-submit" type="submit" disabled={busy}>{busy?tr('Verifying…','جارٍ التحقق…'):tr('Verify email & create account','تأكيد البريد وإنشاء الحساب')}</button>
  </form>
  <div className="pc-verification-actions"><button type="button" onClick={onBack} disabled={busy}>{tr('Edit details','تعديل المعلومات')}</button><button type="button" onClick={resend} disabled={busy||wait>0}>{wait>0?tr(`Resend in ${wait}s`,`أعد الإرسال بعد ${wait} ثانية`):tr('Resend code','إعادة إرسال الرمز')}</button></div>
 </div>;
}
