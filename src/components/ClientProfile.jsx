import useBookingFieldTarget from '../echo/useBookingFieldTarget';
import {bookingText} from '../lib/bookingUiText';
import ClientPersonalFields from './ClientPersonalFields';
import {formatCanadianPhone} from '../lib/canadianPhone';
import {useId,useState} from 'react';
import AccountEmailEditor from './AccountEmailEditor';
import AccountPasswordSetup from './AccountPasswordSetup';
import {apiRequest} from '../lib/api';
import AvatarEditor from './AvatarEditor';
import {confirmDeletion} from '../lib/confirmDeletion';
import {deleteClientAccount} from '../lib/deleteClientAccount';

// "Personal info" tab of the client dashboard: edits only the signed-in person's own profile (PATCH /auth/profile).
const FIELDS=['firstName','lastName','phoneNumber','company','emailNotifications'];
export default function ClientProfile({user,token,onSaved,onDeleted,ar=false}){
 useBookingFieldTarget();
 const tr=text=>bookingText(text,ar);
  const [form,setForm]=useState(()=>({firstName:user?.firstName||'',lastName:user?.lastName||'',phoneNumber:formatCanadianPhone(user?.phoneNumber),company:user?.company||'',emailNotifications:user?.emailNotifications!==false}));
  const [state,setState]=useState({busy:false,error:'',saved:false});
  const formId=useId(),[emailBusy,setEmailBusy]=useState(false);
  const [deletion,setDeletion]=useState({busy:false,error:''});
  const [passwordBusy,setPasswordBusy]=useState(false);
  const removeAccount=async()=>{
    if(state.busy||emailBusy||passwordBusy||deletion.busy)return;
    setDeletion({busy:true,error:''});
    try{
      let storage;try{storage=window.localStorage;}catch{/* Browser storage is optional. */}
      const removed=await deleteClientAccount({user,token,request:apiRequest,confirm:confirmDeletion,storage});
      if(removed){if(onDeleted)await onDeleted();else window.location.replace('/login');return;}
      setDeletion({busy:false,error:''});
    }catch(error){setDeletion({busy:false,error:error.message});}
  };
  const set=key=>value=>{setForm(current=>({...current,[key]:value}));setState(current=>({...current,saved:false}));};
  const dirty=FIELDS.some(key=>form[key]!==(key==='emailNotifications'?user?.emailNotifications!==false:key==='phoneNumber'?formatCanadianPhone(user?.phoneNumber):user?.[key]||''));
  const submit=async event=>{
    event.preventDefault();
    if(state.busy||emailBusy||passwordBusy||deletion.busy)return;
    setState({busy:true,error:'',saved:false});
    try{const {user:next}=await apiRequest('/auth/profile',{method:'PATCH',token,body:{...form,phoneNumber:formatCanadianPhone(form.phoneNumber)}});onSaved?.(next);setState({busy:false,error:'',saved:true});}
    catch(error){setState({busy:false,error:error.message,saved:false});}
  };
  return <>
    <header className="cw-heading"><div><h1>{tr("Personal info")}</h1><p>{tr("Keep your contact details current so we can reach you about your events.")}</p></div></header>
    <section className="cw-profile-editor" aria-label={tr("Personal information")}>
    <AvatarEditor user={user} token={token} onChanged={onSaved}/>
    <AccountEmailEditor ar={ar} user={user} token={token} onSaved={onSaved} onBusyChange={setEmailBusy} disabled={state.busy||passwordBusy||deletion.busy}/>
    <AccountPasswordSetup key={user?.email} email={user?.email} hasPassword={user?.hasPassword} ar={ar} onBusyChange={setPasswordBusy} disabled={state.busy||emailBusy||deletion.busy}/>
    <form id={formId} className="cw-panel cw-profile" onSubmit={submit} inert={deletion.busy}>
      <ClientPersonalFields form={form} user={user} ar={ar} onChange={(key,value)=>set(key)(value)}/>
      <label className="cw-profile-wide cw-profile-toggle"><span><strong>{tr("Receive notifications via email")}</strong><small>{tr("Quote reminders and updates about your events. Account and booking confirmations are always sent.")}</small></span><input type="checkbox" role="switch" checked={form.emailNotifications} onChange={e=>set('emailNotifications')(e.target.checked)}/></label>
      <p className="cw-profile-email">{tr("Signed in as")}<strong>{user?.email}</strong></p>
    </form>
    <footer className="cw-profile-actions" aria-label={tr("Save personal information")}>{state.error&&<p role="alert" className="cw-profile-error">{state.error}</p>}{state.saved&&<p role="status">{tr("Changes saved.")}</p>}<button className="primary-button" type="submit" form={formId} disabled={state.busy||emailBusy||passwordBusy||deletion.busy||!dirty}>{state.busy?tr("Saving…"):tr("Save changes")}</button></footer>
    </section>
    {!user?.isAdmin&&<div className="cw-danger-zone"><section className="cw-panel cw-account-delete" aria-labelledby="delete-account-title">
      <div><h2 id="delete-account-title">{tr("Delete account")}</h2><p>{tr("Permanently delete your profile, saved drafts and Echo conversations. Submitted bookings remain with the Echo team and are not cancelled.")}</p></div>
      {deletion.error&&<p role="alert" className="cw-profile-error">{deletion.error}</p>}
      <button type="button" disabled={state.busy||emailBusy||passwordBusy||deletion.busy} onClick={removeAccount}>{deletion.busy?tr("Deleting account…"):tr("Delete account")}</button>
    </section></div>}
  </>;
}
