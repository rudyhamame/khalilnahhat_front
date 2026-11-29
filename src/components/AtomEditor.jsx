import BookingDatePicker from './BookingDatePicker';
import {confirmBookingChange} from '../lib/confirmBookingChange';
import {useEffect,useRef,useState} from 'react';
import {fields,getPath,optionName,validValue} from '../lib/eventOrderCore.mjs';
import {FileText,Trash2,Upload} from 'lucide-react';
import {uploadEventFile} from '../lib/api';
import './atomEditor.css';

// File size for the thumbnail: stored with the file, else asked from the server once (older uploads have none).
function FileSize({item}){
 const [fetched,setFetched]=useState(0),known=Number(item.size)||0,bytes=known||fetched;
 useEffect(()=>{if(known||!/^https:/.test(item.url||''))return;let alive=true;fetch(item.url,{method:'HEAD'}).then(r=>{const length=Number(r.headers.get('content-length'));if(alive&&length>0)setFetched(length);}).catch(()=>{});return()=>{alive=false;};},[item.url,known]);
 return bytes>0?<b>{bytes<1024*1024?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1024/1024).toFixed(1)} MB`}</b>:null;
}
// Event time is edited as one range, exactly like the Booking page: 30-minute slots, the end after the start (up to the next day).
const TIME_PATHS=['event.startTime','event.endTime'];
const toMinutes=text=>{const match=/^(\d{2}):(\d{2})$/.exec(text||'');return match?Number(match[1])*60+Number(match[2]):null;};
const toText=minutes=>`${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
const clock=(minutes,ar)=>{const hour=Math.floor(minutes/60)%24;return `${hour%12||12}:${String(minutes%60).padStart(2,'0')} ${hour<12?(ar?'ص':'AM'):(ar?'م':'PM')}`;};
const START_SLOTS=Array.from({length:48},(_,i)=>i*30);
// Atoms a booking edits through other flows: priced choices go through "Request changes", the account owns personal info, the map owns venue data.
const ELSEWHERE=new Set(['services','equipment','music.djRequested','music.mcRequested','rental.requested','customer.email','event.venue.latitude','event.venue.longitude','event.venue.source','event.venue.sourceId','event.venue.sourceAttribution']);
const LISTS={tags:()=> '',links:()=> '',attachments:null,songs:()=>({phase:'',song:''}),pairs:()=>({language:'',dialect:''})};
const blank=field=>field.type in LISTS?[]:field.type==='boolean'||field.type==='number'||field.options?null:'';
// Edit, add, delete and reorder one data atom of a saved booking. The server keeps the history ("Booking modified") and re-checks availability.
export default function AtomEditor({line,order,ar=false,onSave,onClose,token,staged=false}){
 const tr=(en,arabic)=>ar?arabic:en,path=line.reviewPath||line.key,field=fields.find(item=>item.key===path);
 const dialog=useRef(null),[value,setValue]=useState(()=>{const current=field?getPath(order,path):null;return current??blank(field||{})}),[title,setTitle]=useState(()=>order?.event?.title||''),[range,setRange]=useState(()=>{const start=toMinutes(order?.event?.startTime);let end=toMinutes(order?.event?.endTime);if(start!==null&&end!==null&&end<=start)end+=1440;return {start,end};}),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[preview,setPreview]=useState(null),[blobUrl,setBlobUrl]=useState(''),[error,setError]=useState('');
 useEffect(()=>{dialog.current?.showModal();},[]);
 const locked=!field||ELSEWHERE.has(path)||path.startsWith('customer.')||['multi'].includes(field.type);
 const list=field&&field.type in LISTS,canAdd=list&&LISTS[field.type],move=(index,by)=>setValue(items=>{const next=[...items],to=index+by;if(to<0||to>=next.length)return items;[next[index],next[to]]=[next[to],next[index]];return next;});
 const clean=()=>list?value.filter(item=>typeof item==='string'?item.trim():Object.values(item).some(text=>String(text).trim())):typeof value==='string'&&!value.trim()?null:value;
 const isTime=TIME_PATHS.includes(path);
 const save=async(next,acknowledgeReset=false)=>{setBusy(true);setError('');try{if(isTime){const cleared=next===null||range.start===null;await onSave('event.startTime',cleared?null:toText(range.start),acknowledgeReset);await onSave('event.endTime',cleared||range.end===null?null:toText(range.end),acknowledgeReset);onClose();return;}await onSave(path,next,acknowledgeReset);if(path==='event.type'&&next==='other')await onSave('event.title',title.trim(),false);onClose();}catch(e){
  if(e.payload?.code==='RESET_REQUIRED'){if(await confirmBookingChange(e.message,{ar})){setBusy(false);return save(next,true);}setBusy(false);return;}
  setError(e.message);setBusy(false);}};
 // A PDF is fetched and shown from a local blob, so it opens in the viewer even if the server marks it as a download.
 useEffect(()=>{
  const item=preview!==null?value[preview]:null;setBlobUrl('');
  if(!item||path.endsWith('photos')||!/^https:/.test(item.url||''))return;
  let alive=true,made='';
  fetch(item.url).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(buffer=>{if(!alive)return;made=URL.createObjectURL(new Blob([buffer],{type:'application/pdf'}));setBlobUrl(made);}).catch(()=>{if(alive){window.open(item.url,'_blank','noopener,noreferrer');setPreview(null);}});
  return()=>{alive=false;if(made)URL.revokeObjectURL(made);};
 },[preview]); // eslint-disable-line react-hooks/exhaustive-deps
 const MAX_FILE=1024*1024; // 1 MB per file
 const upload=async files=>{
  const allowed=path.endsWith('photos')?/\.(jpe?g|png|webp)$/i:/\.(pdf|docx?|txt)$/i,wrongType=files.filter(file=>!allowed.test(file.name));files=files.filter(file=>allowed.test(file.name));
  if(wrongType.length){setError(tr(`Not accepted: ${wrongType.map(file=>file.name).join(', ')}. Use ${path.endsWith('photos')?'JPG, PNG or WEBP':'PDF, DOC, DOCX or TXT'}.`,`غير مقبول: ${wrongType.map(file=>file.name).join('، ')}`));if(!files.length)return;}
  const tooBig=files.filter(file=>file.size>MAX_FILE);files=files.filter(file=>file.size<=MAX_FILE);
  if(tooBig.length){setError(tr(`Files can be at most 1 MB: ${tooBig.map(file=>file.name).join(', ')}`,`الحد الأقصى للملف 1 ميغابايت: ${tooBig.map(file=>file.name).join('، ')}`));if(!files.length)return;}
  const kind=path.endsWith('photos')?'photo':'file';setUploading(true);if(!tooBig.length&&!wrongType.length)setError('');
  try{for(const file of files){const saved=await uploadEventFile(file,kind,token);setValue(items=>[...items,{url:saved.url,name:(saved.name||file.name).replace(/\.[^.]{1,5}$/,''),comment:'',size:saved.size||file.size,...(saved.sha256?{sha256:saved.sha256}:{})}]);}}
  catch(e){setError(e.message);}finally{setUploading(false);}
 };
 const set=(index,patch)=>setValue(items=>items.map((item,at)=>at===index?(typeof item==='string'?patch:{...item,...patch}):item));
 const row=(item,index)=><li key={index}>
  {['tags','links'].includes(field.type)&&<input type={field.type==='links'?'url':'text'} placeholder={field.type==='links'?'https://':undefined} value={item} aria-label={line.label} maxLength={80} onChange={e=>set(index,e.target.value)}/>}
  {field.type==='attachments'&&(()=>{const photo=path.endsWith('photos'),ext=(String(item.url||'').split('?')[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]||(photo?'img':'file')).toUpperCase();return <span className="atom-editor-thumb" aria-hidden="true"><FileText size={28} strokeWidth={1.4}/><FileSize item={item}/><em>{ext}</em></span>;})()}
  {field.type==='attachments'&&<><input value={item.name||''} aria-label={tr('Name','الاسم')} placeholder={tr('Give it a name','أعطه اسماً')} maxLength={160} onChange={e=>set(index,{name:e.target.value})}/><input value={item.comment||''} aria-label={tr('Comment','التعليق')} placeholder={tr('Comment (optional)','تعليق (اختياري)')} maxLength={500} onChange={e=>set(index,{comment:e.target.value})}/></>}
  {field.type==='songs'&&<><input value={item.phase} aria-label={tr('Moment','اللحظة')} placeholder={tr('Moment','اللحظة')} maxLength={80} onChange={e=>set(index,{phase:e.target.value})}/><input value={item.song} aria-label={tr('Song','الأغنية')} placeholder={tr('Song','الأغنية')} maxLength={200} onChange={e=>set(index,{song:e.target.value})}/></>}
  {field.type==='pairs'&&<><input value={item.language} aria-label={tr('Language','اللغة')} placeholder={tr('Language','اللغة')} maxLength={80} onChange={e=>set(index,{language:e.target.value})}/><input value={item.dialect} aria-label={tr('Dialect','اللهجة')} placeholder={tr('Dialect','اللهجة')} maxLength={80} onChange={e=>set(index,{dialect:e.target.value})}/></>}
  {field.type==='attachments'&&/^https:/.test(item.url||'')&&<button type="button" className="atom-editor-preview-btn" aria-pressed={preview===index} aria-label={tr('Preview','معاينة')} title={tr('Preview','معاينة')} onClick={()=>setPreview(preview===index?null:index)}>{tr('Preview','معاينة')}</button>}
  {field.type!=='attachments'&&<><button type="button" onClick={()=>move(index,-1)} disabled={index===0} aria-label={tr('Move up','تحريك لأعلى')}>↑</button>
  <button type="button" onClick={()=>move(index,1)} disabled={index===value.length-1} aria-label={tr('Move down','تحريك لأسفل')}>↓</button></>}
  <button type="button" onClick={()=>setValue(items=>items.filter((_,at)=>at!==index))} aria-label={tr('Delete','حذف')} title={tr('Delete','حذف')}><Trash2 size={16}/></button></li>;
 const control=()=>{
  if(path==='event.date')return <BookingDatePicker value={value||''} onChange={setValue} ar={ar} disabled={busy}/>;
  if(isTime){
   const ends=range.start===null?[]:Array.from({length:47},(_,i)=>range.start+30*(i+1));
   return <div className="atom-editor-time"><label><span>{tr('Start time','وقت البدء')}</span><select value={range.start??''} onChange={event=>{const start=event.target.value===''?null:Number(event.target.value);setRange(current=>({start,end:start===null||current.end===null||current.start===null?null:current.end+(start-current.start)}));}}><option value="">{tr('Not set','غير محدد')}</option>{START_SLOTS.map(slot=><option key={slot} value={slot}>{clock(slot,ar)}</option>)}</select></label>
    <label><span>{tr('End time','وقت الانتهاء')}</span><select value={range.end??''} disabled={range.start===null} onChange={event=>setRange(current=>({...current,end:event.target.value===''?null:Number(event.target.value)}))}><option value="">{tr('Choose end time','اختر وقت الانتهاء')}</option>{ends.map(slot=><option key={slot} value={slot}>{clock(slot,ar)}{slot>=1440?tr(' (next day)',' (اليوم التالي)'):''}</option>)}</select></label></div>;
  }
  if(list)return <><ul className={`atom-editor-list${field.type==='attachments'?' is-files':''}`}>{value.map(row)}</ul>{field.type==='attachments'&&preview!==null&&value[preview]&&<div className="atom-editor-preview"><header><b>{value[preview].name}</b><button type="button" aria-label={tr('Close preview','إغلاق المعاينة')} onClick={()=>setPreview(null)}>✕</button></header>{/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(value[preview].url)||path.endsWith('photos')?<img src={value[preview].url} alt={value[preview].name}/>:blobUrl?<object data={`${blobUrl}#toolbar=1&view=FitH`} type="application/pdf" aria-label={value[preview].name}/>:<p>{tr('Opening…','جارٍ الفتح…')}</p>}</div>}
  {canAdd&&<button type="button" onClick={()=>setValue(items=>[...items,LISTS[field.type]()])}>+ {tr('Add','إضافة')}</button>}{field.type==='attachments'&&<label className="atom-editor-upload" onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();const files=[...event.dataTransfer.files];if(files.length&&!uploading&&!busy)upload(files);}}><Upload size={18} strokeWidth={1.6} aria-hidden="true"/><span>{uploading?tr('Uploading…','جارٍ الرفع…'):tr('Drop files here or click to add','أسقط الملفات هنا أو اضغط للإضافة')}</span><small>{path.endsWith('photos')?'JPG · PNG · WEBP':'PDF · DOC · DOCX · TXT'} · {tr('max 1 MB per file','الحد 1 ميغابايت للملف')} · {value.length} / {path.endsWith('photos')?10:5} {path.endsWith('photos')?tr('photos','صور'):tr('documents','مستندات')}</small><input type="file" multiple disabled={uploading||busy} accept={path.endsWith('photos')?'image/jpeg,image/png,image/webp':'.pdf,.doc,.docx,.txt'} onChange={event=>{const files=[...event.target.files];event.target.value='';if(files.length)upload(files);}}/></label>}</>;
  if(field.type==='boolean')return <select value={value===null?'':String(value)} onChange={e=>setValue(e.target.value===''?null:e.target.value==='true')}><option value="">{tr('Not set','غير محدد')}</option><option value="true">{tr('Yes','نعم')}</option><option value="false">{tr('No','لا')}</option></select>;
  if(field.options)return <select value={value??''} onChange={e=>setValue(e.target.value||null)}><option value="">{tr('Not set','غير محدد')}</option>{field.options.map(option=><option key={option} value={option}>{optionName(path,option,ar)||option}</option>)}</select>;
  if(field.type==='textarea')return <textarea rows={4} value={value??''} maxLength={field.max||2000} onChange={e=>setValue(e.target.value)}/>;
  if(field.type==='number')return <input type="number" min="0" max={field.max} value={value??''} onChange={e=>setValue(e.target.value===''?null:Number(e.target.value))}/>;
  return <input type={['date','time','tel','email'].includes(field.type)?field.type:'text'} value={value??''} maxLength={field.max||200} onChange={e=>setValue(e.target.value)}/>;
 };
 const next=locked?null:isTime?'range':clean(),needsTitle=path==='event.type'&&next==='other'&&!title.trim(),invalid=!locked&&(isTime?(range.start!==null)!==(range.end!==null):needsTitle||(next!==null&&!(list&&!next.length)&&!validValue(field,next)));
 return <dialog ref={dialog} className="atom-editor" onClose={onClose} dir={ar?'rtl':'ltr'} aria-labelledby="atom-editor-title">
  <form method="dialog" onSubmit={e=>{e.preventDefault();if(!locked&&!invalid)save(next);}}>
   <h3 id="atom-editor-title">{line.label}</h3>
   {locked?<p>{tr('This detail is changed elsewhere: personal info in your account, priced services and equipment with “Request changes”, venue map data by picking the venue.','تُعدّل هذه المعلومة من مكان آخر: المعلومات الشخصية من حسابك، والخدمات والمعدات المسعّرة عبر «طلب تعديلات»، وبيانات الخريطة باختيار المكان.')}</p>:control()}
   {!locked&&path==='event.type'&&value==='other'&&<label className="atom-editor-other">{tr('Your event type','نوع مناسبتك')}<input value={title} maxLength={200} required autoFocus placeholder={tr('e.g. Community gathering','مثال: تجمّع مجتمعي')} onChange={e=>setTitle(e.target.value)}/></label>}
   {invalid&&!needsTitle&&<p role="alert">{tr('That value is not valid for this detail.','هذه القيمة غير صالحة.')}</p>}
   {error&&<p role="alert">{error}</p>}
   <div className="atom-editor-actions">
    {!locked&&<button type="submit" disabled={busy||uploading||invalid}>{busy?tr('Saving…','جارٍ الحفظ…'):staged?tr('Apply change','تطبيق التعديل'):tr('Save','حفظ')}</button>}
    {!locked&&<button type="button" disabled={busy} onClick={()=>save(isTime?null:blank(field))}>{tr('Clear','مسح')}</button>}
    <button type="button" onClick={onClose}>{tr('Cancel','إلغاء')}</button>
   </div>
  </form>
 </dialog>;
}
