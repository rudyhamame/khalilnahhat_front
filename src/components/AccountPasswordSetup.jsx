import {useEffect,useId,useState} from 'react';
import {apiRequest} from '../lib/api';
import {bookingText} from '../lib/bookingUiText';

export default function AccountPasswordSetup({email,hasPassword=false,ar=false,disabled=false,onBusyChange}){
 const tr=text=>bookingText(text,ar),titleId=useId();
 const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState(''),[wait,setWait]=useState(0);
 useEffect(()=>{if(wait<=0)return;const timer=setTimeout(()=>setWait(value=>value-1),1000);return()=>clearTimeout(timer);},[wait]);
 const send=async()=>{
  if(busy||disabled||wait>0||!email)return;
  setBusy(true);onBusyChange?.(true);setError('');setSent(false);
  try{
   await apiRequest('/auth/forgot-password',{method:'POST',body:{email}});
   setSent(true);setWait(60);
  }catch(problem){setError(problem.message||tr('The password setup email could not be sent.'));if(problem.retryAfter)setWait(problem.retryAfter);}
  finally{setBusy(false);onBusyChange?.(false);}
 };
 return <section className="cw-email-editor cw-password-setup" aria-labelledby={titleId}>
  <h2 id={titleId}>{tr(hasPassword?'Change password':'Add a password')}</h2>
  <p>{tr(hasPassword?'Change the password you use to sign in to your account.':'Add a password to your account to sign in with your email and password instead of Google.')}</p>
  <p>{tr('We’ll email a secure link to')} <strong dir="auto">{email}</strong>. {tr('Open the link to choose a password of at least 8 characters. The link expires in one hour.')}</p>
  {sent&&<p role="status">{tr('Check your inbox and spam folder for the password link. After saving your password, sign in with your email and new password.')}</p>}
  {error&&<p className="cw-profile-error" role="alert">{error}</p>}
  <div className="cw-email-actions"><button type="button" className="primary-button" onClick={send} disabled={busy||disabled||wait>0||!email}>{busy?tr('Please wait…'):wait>0?ar?`إعادة الإرسال بعد ${wait} ث`:`Resend in ${wait}s`:sent?tr('Resend password link'):tr(hasPassword?'Email me a password change link':'Email me a password link')}</button></div>
 </section>;
}
