import {useEffect,useState} from 'react';
import {ArrowUpRight,Check,Mail,ShieldCheck} from 'lucide-react';
import EchoShell from '../echo/EchoShell';
import ClientPersonalFields from './ClientPersonalFields';
import AvatarEditor from './AvatarEditor';
import SignupVerification from './SignupVerification';
import {apiRequest} from '../lib/api';
import {formatCanadianPhone} from '../lib/canadianPhone';
import {missingProfileFields} from '../lib/profileCompletionCore.mjs';
import './signupCompletion.css';

export default function SignupCompletionPage({user,token,signupToken,native=false,lang,onCompleted,onLogout}){
 const ar=lang.lang==='ar',tr=(en,arabic)=>ar?arabic:en;
 const [profile,setProfile]=useState(user),[photoBusy,setPhotoBusy]=useState(false);
 const [form,setForm]=useState(()=>({firstName:user.firstName||'',lastName:user.lastName||'',phoneNumber:formatCanadianPhone(user.phoneNumber),company:user.company||''}));
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[showPassword,setShowPassword]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[verifying,setVerifying]=useState(false),[wait,setWait]=useState(60);
 useEffect(()=>{document.documentElement.classList.add('echo-profile-completion-open');return()=>document.documentElement.classList.remove('echo-profile-completion-open');},[]);
 const save=async event=>{
  event.preventDefault();if(busy||photoBusy)return;
  const missing=missingProfileFields({...form,email:profile.email});
  if(missing.length){setError(missing.includes('phoneNumber')?tr('Enter a complete phone number, including its area code.','أدخل رقم هاتف كاملاً مع رمز المنطقة.'):tr('Complete all required personal details.','أكمل جميع المعلومات الشخصية المطلوبة.'));return;}
  if(native&&(password.length<8||password!==confirm)){setError(password.length<8?tr('Use at least 8 characters.','استخدم ٨ أحرف على الأقل.'):tr('Passwords do not match.','كلمتا المرور غير متطابقتين.'));return;}
  setBusy(true);setError('');
  try{
   const body={...form,firstName:form.firstName.trim(),lastName:form.lastName.trim(),company:form.company.trim(),phoneNumber:formatCanadianPhone(form.phoneNumber)};
   if(native){const result=await apiRequest('/auth/signup',{method:'POST',body:{...body,email:profile.email,password}});if(!result.pending)throw Error(tr('Could not send a verification code. Please try again.','تعذر إرسال رمز التأكيد. حاول مجدداً.'));setWait(Math.max(1,result.retryAfter||60));setPassword('');setConfirm('');setVerifying(true);setBusy(false);return;}
   const {user:updated,token:createdToken}=await apiRequest(signupToken?'/auth/google/complete':'/auth/profile',{method:signupToken?'POST':'PATCH',token,body:{...(signupToken?{signupToken}:{}),...body}});
   if(!updated||updated.profileCompletionRequired||missingProfileFields(updated).length)throw new Error(tr('Your profile is still incomplete. Please review your details.','ملفك غير مكتمل بعد. يرجى مراجعة معلوماتك.'));
   await onCompleted(updated,createdToken);
  }catch(failure){setError(failure.message);setBusy(false);}
 };
 return <EchoShell lang={lang} user={token?profile:null} onLogout={onLogout}>
  <div className="profile-completion-page" dir={ar?'rtl':'ltr'}>
   <aside className="pc-welcome" aria-label={tr('Welcome to Echo','أهلاً بك في إيكو')}>
    <span className="pc-eyebrow">{tr('YOUR BACKSTAGE PASS','تذكرتك إلى الكواليس')}</span>
    <h1>{tr('Make it','لنصنع')}<em>{tr('your night.','ليلتك.')}</em></h1>
    <p>{tr('One profile. Every great event.','ملف واحد. لكل مناسبة رائعة.')}</p>
    <img src="/echo/login-hero-khalil.webp" width="1016" height="1536" alt="" aria-hidden="true"/>
   </aside>
   <section className="pc-card" aria-labelledby="pc-title">
    <div className="pc-step">{native?<Mail size={16} aria-hidden="true"/>:<Check size={16} aria-hidden="true"/>}{native?tr('Email signup','التسجيل بالبريد الإلكتروني'):tr('Google connected','تم الربط مع Google')}<span>{verifying?tr('Verify your email','تأكيد البريد الإلكتروني'):tr('Your details','معلوماتك')}</span></div>
    <h2 id="pc-title">{verifying?tr('Check your','تحقّق من'):tr('A little more','لنُكمل')} <em>{verifying?tr('inbox.','بريدك.'):tr('about you.','معلوماتك.')}</em></h2>
    {verifying?<SignupVerification email={profile.email} ar={ar} initialWait={wait} onVerified={result=>onCompleted(result.user,result.token)} onBack={()=>{setVerifying(false);setError('');}}/>:<>
    <p className="pc-intro">{tr('Complete the required details before your account is created. Company and profile photo are optional.','أكمل المعلومات المطلوبة قبل إنشاء حسابك. اسم الشركة والصورة الشخصية اختياريان.')}</p>
    <form onSubmit={save} aria-busy={busy}>
     <label className="pc-email">{tr('Email address','البريد الإلكتروني')}<span><input name="email" type="email" maxLength={254} value={profile.email} readOnly={!native} required autoComplete="email" onChange={e=>setProfile(current=>({...current,email:e.target.value}))}/>{!native&&<b><ShieldCheck size={14} aria-hidden="true"/>{tr('Verified','مؤكّد')}</b>}</span></label>
     <div className="pc-fields"><ClientPersonalFields form={form} ar={ar} disabled={busy||photoBusy} onChange={(key,value)=>{setForm(current=>({...current,[key]:value}));setError('');}}/>
     {native&&<><label>{tr('Password *','كلمة المرور *')}<input name="password" type={showPassword?'text':'password'} autoComplete="new-password" required minLength={8} maxLength={128} value={password} disabled={busy} onChange={e=>{setPassword(e.target.value);setError('');}}/></label><label>{tr('Confirm password *','تأكيد كلمة المرور *')}<input name="confirmPassword" type={showPassword?'text':'password'} autoComplete="new-password" required minLength={8} maxLength={128} value={confirm} disabled={busy} onChange={e=>{setConfirm(e.target.value);setError('');}}/></label><label className="pc-show-password cw-profile-wide"><input type="checkbox" checked={showPassword} onChange={e=>setShowPassword(e.target.checked)}/>{tr('Show password','إظهار كلمة المرور')}</label></>}
     </div>
     <details className="pc-photo"><summary>{tr('Profile photo','الصورة الشخصية')} <span>{tr('(optional)','(اختياري)')}</span></summary>{signupToken||native?<p>{native?tr('You can add a photo later in Personal info.','يمكنك إضافة صورة لاحقاً من المعلومات الشخصية.'):tr('Your Google photo will be imported when available. You can change it later in Personal info.','سنستورد صورة Google إن توفرت. يمكنك تعديلها لاحقاً من المعلومات الشخصية.')}</p>:<AvatarEditor user={profile} token={token} onChanged={setProfile} onBusyChange={setPhotoBusy}/>}</details>
     {error&&<p className="pc-error" role="alert">{error}</p>}
     <button className="pc-submit" type="submit" disabled={busy||photoBusy}>{busy?tr('One moment…','لحظة واحدة…'):native?tr('Send verification code','إرسال رمز التأكيد'):signupToken?tr('Create account & continue','إنشاء الحساب والمتابعة'):tr('Save & continue','حفظ ومتابعة')}<ArrowUpRight size={19} aria-hidden="true"/></button>
     <p className="pc-footnote">{tr('You can update your details later in Personal info.','يمكنك تعديل معلوماتك لاحقاً من المعلومات الشخصية.')}</p>
    </form></>}
    <button className="pc-signout" type="button" onClick={onLogout} disabled={busy||photoBusy}>{token?tr('Sign out','تسجيل الخروج'):tr('Back to sign in','العودة لتسجيل الدخول')}</button>
   </section>
  </div>
 </EchoShell>;
}
