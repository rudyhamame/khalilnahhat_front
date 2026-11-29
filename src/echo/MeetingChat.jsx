import {Fragment,useEffect,useRef,useState} from 'react';
import {Check,CheckCheck,Copy,MessageCircle,Pencil,Send} from 'lucide-react';
import {meetingMessageStatus} from '../lib/meetingChat';

export default function MeetingChat({messages,role,ready,text,onTextChange,onSend,onEdit,onSeen,sending=false,ar=false}){
 const tr=(en,arabic)=>ar?arabic:en,log=useRef(null);
 const [editing,setEditing]=useState(null),[draft,setDraft]=useState(''),[saving,setSaving]=useState(false),[error,setError]=useState(''),[menu,setMenu]=useState(null);
 useEffect(()=>{if(menu===null)return undefined;const away=event=>{if(!event.target.closest?.('[data-message-menu]'))setMenu(null);},esc=event=>{if(event.key==='Escape')setMenu(null);};document.addEventListener('pointerdown',away);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('pointerdown',away);document.removeEventListener('keydown',esc);};},[menu]);
 useEffect(()=>{log.current?.scrollTo({top:log.current.scrollHeight});},[messages.length]);
 useEffect(()=>{
  const list=log.current;if(!list||!ready)return;
  const read=()=>{
   if(document.visibilityState!=='visible'||!document.hasFocus()||!list.getClientRects().length)return;
   const bounds=list.getBoundingClientRect();
   const ids=[...list.querySelectorAll('[data-unseen]')].filter(node=>{const rect=node.getBoundingClientRect();return rect.bottom>Math.max(bounds.top,0)&&rect.top<Math.min(bounds.bottom,window.innerHeight);}).map(node=>Number(node.dataset.message));
   if(ids.length)onSeen(ids);
  };
  const observer=new IntersectionObserver(read,{root:list,threshold:.5});
  list.querySelectorAll('[data-unseen]').forEach(node=>observer.observe(node));
  list.addEventListener('scroll',read);document.addEventListener('visibilitychange',read);window.addEventListener('focus',read);read();
  return()=>{observer.disconnect();list.removeEventListener('scroll',read);document.removeEventListener('visibilitychange',read);window.removeEventListener('focus',read);};
 },[messages,ready,onSeen]);
 const save=async event=>{
  event.preventDefault();if(!draft.trim()||saving)return;setSaving(true);setError('');
  try{await onEdit(editing,draft.trim());setEditing(null);}catch(failure){setError(failure.message||tr('Message could not be edited.','تعذر تعديل الرسالة.'));}finally{setSaving(false);}
 };
 return <section className="meeting-room-chat" aria-label={tr('Chat','الدردشة')}>
  <h3><MessageCircle size={15}/>{tr('Chat','الدردشة')}</h3>
  {role!=='host'&&<p className="meeting-chat-note">{tr('Chat is open 24/7 — no appointment needed. Whenever Khalil is online, he will answer your messages.','الدردشة متاحة على مدار الساعة — لا حاجة لموعد. كلما كان خليل متصلاً سيرد على رسائلك.')}</p>}
  <ol ref={log} aria-live="polite">{messages.length?messages.map((item,index)=>{
   const day=value=>new Date(value).toLocaleDateString(ar?'ar-CA':'en-CA',{timeZone:'America/Toronto'}),newDay=item.at&&(index===0||day(messages[index-1].at)!==day(item.at)),dayLabel=newDay?new Date(item.at).toLocaleDateString(ar?'ar-CA':'en-CA',{dateStyle:'medium',timeZone:'America/Toronto'}):'',clock=item.at?new Date(item.at).toLocaleTimeString(ar?'ar-CA':'en-CA',{timeStyle:'short',timeZone:'America/Toronto'}):'';
   const mine=item.from===role,status=meetingMessageStatus(item),statusLabel=({sent:tr('Sent','أُرسلت'),delivered:tr('Delivered','تم التسليم'),seen:tr('Seen','شوهدت')})[status];
   return <Fragment key={item.seq}>{newDay&&<li className="meeting-chat-day" aria-hidden="false"><span>{dayLabel}</span></li>}<li className={`${mine?'is-mine':''}${item.canEdit&&editing!==item.seq?' is-editable':''}`} data-message={item.seq} data-message-menu="" onClick={item.canEdit&&editing!==item.seq?()=>setMenu(menu===item.seq?null:item.seq):undefined} data-unseen={!mine&&!item.seenAt?'':undefined}>
    <small>{mine?tr('You','أنت'):item.name}</small>
    {editing===item.seq?<form className="meeting-chat-edit" onSubmit={save}><textarea autoFocus rows={2} maxLength={1000} value={draft} disabled={saving} aria-label={tr('Edit message','تعديل الرسالة')} onChange={event=>setDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Escape'&&!saving){event.preventDefault();setEditing(null);}}}/><div><button type="submit" disabled={saving||!draft.trim()}>{saving?tr('Saving…','جارٍ الحفظ…'):tr('Save','حفظ')}</button><button type="button" disabled={saving} onClick={()=>setEditing(null)}>{tr('Cancel','إلغاء')}</button></div>{error&&<p role="alert">{error}</p>}</form>:<p>{item.text}</p>}
    <div className="meeting-chat-meta">{clock&&<time className="meeting-chat-time" dateTime={item.at}>{clock}</time>}{item.editedAt&&<small>{tr('Edited','معدّلة')}</small>}{mine&&<span className={`meeting-chat-receipt is-${status}`} role="img" aria-label={statusLabel} title={statusLabel}>{status==='sent'?<Check size={15} aria-hidden="true"/>:<CheckCheck size={15} aria-hidden="true"/>}</span>}</div>
   {menu===item.seq&&item.canEdit&&editing!==item.seq&&<div className="meeting-chat-menu" role="menu"><button type="button" role="menuitem" onClick={event=>{event.stopPropagation();setMenu(null);setEditing(item.seq);setDraft(item.text);setError('');}}><Pencil size={14} aria-hidden="true"/>{tr('Edit message','تعديل الرسالة')}</button><button type="button" role="menuitem" onClick={event=>{event.stopPropagation();setMenu(null);void navigator.clipboard?.writeText(item.text);}}><Copy size={14} aria-hidden="true"/>{tr('Copy text','نسخ النص')}</button></div>}</li></Fragment>;
  }):<li className="is-empty">{tr('No messages yet.','لا توجد رسائل بعد.')}</li>}</ol>
  <form className="meeting-chat-compose" onSubmit={onSend}><input value={text} maxLength={1000} placeholder={tr('Write a message…','اكتب رسالة…')} onChange={event=>onTextChange(event.target.value)} aria-label={tr('Message','الرسالة')}/><button type="submit" disabled={!ready||sending||!text.trim()} aria-label={tr('Send','إرسال')}><Send size={16}/></button></form>
 </section>;
}
