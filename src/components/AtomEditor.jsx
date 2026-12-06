import {useTree} from '../lib/tree';
import {customServiceOfferings} from '../lib/serviceOfferings';
import DjBookingForm from '../echo/DjBookingForm';
import EventTypeColumn from '../echo/EventTypeColumn';
import TagInput from '../echo/TagInput';
import BookingDatePicker from './BookingDatePicker';
import EquipmentRentalPicker from './EquipmentRentalPicker';
import {confirmBookingChange} from '../lib/confirmBookingChange';
import {useEffect,useRef,useState} from 'react';
import {fields,aiFields,getPath,optionName,validValue,validPostalCode} from '../lib/eventOrderCore.mjs';
import {FileText,MapPin,Search,Trash2,Upload,X} from 'lucide-react';
import {uploadEventFile} from '../lib/api';
import {findVenues} from '../lib/venueSearch';
import {rankVenues} from '../lib/venueLexical';
import {venueAddressParts} from '../lib/venueAddressParts';
import {venueSelectionChanges} from '../lib/bookingFlow.mjs';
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
// Account-owned personal info and map-generated venue metadata are edited by their dedicated controls.
const ELSEWHERE=new Set(['customer.email','event.venue.country','event.venue.latitude','event.venue.longitude','event.venue.source','event.venue.sourceId','event.venue.sourceAttribution']);
const LISTS={tags:()=> '',links:()=> '',attachments:null,songs:()=>({phase:'',song:''}),pairs:()=>({language:'',dialect:''})};
const blank=field=>field.type in LISTS||['multi','equipment'].includes(field.type)?[]:field.type==='boolean'||field.type==='number'||field.options?null:'';
// Edit, add, delete and reorder one data atom of a saved booking. The server keeps the history ("Booking modified") and re-checks availability.
export default function AtomEditor({line,order,ar=false,onSave,onClose,token,staged=false,equipment=[]}){
 const {catalog:serviceCatalog}=useTree();
 const tr=(en,arabic)=>ar?arabic:en,path=line.reviewPath||line.key,field=aiFields.find(item=>item.key===path)||fields.find(item=>item.key===path);
 const dialog=useRef(null),[value,setValue]=useState(()=>{const current=field?getPath(order,path):null;return current??blank(field||{})}),[title,setTitle]=useState(()=>order?.event?.title||''),[range,setRange]=useState(()=>{const start=toMinutes(order?.event?.startTime);let end=toMinutes(order?.event?.endTime);if(start!==null&&end!==null&&end<=start)end+=1440;return {start,end};}),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[venueQuery,setVenueQuery]=useState(()=>order?.event?.venue?.name||''),[venueHits,setVenueHits]=useState({busy:false,items:[],error:''}),[place,setPlace]=useState(null),[preview,setPreview]=useState(null),[blobUrl,setBlobUrl]=useState(''),[error,setError]=useState('');
 useEffect(()=>{dialog.current?.showModal();},[]);
 // Venue name: search the map, like the Booking page; picking a result fills the whole address.
 useEffect(()=>{
  if(path!=='event.venue.name')return undefined;
  const text=venueQuery.trim();if(text.length<3||place){setVenueHits({busy:false,items:[],error:''});return undefined;}
  const controller=new AbortController();setVenueHits(current=>({...current,busy:true,error:''}));
  const timer=setTimeout(async()=>{try{let found=await findVenues(text,{token,signal:controller.signal,scope:'gta'});if(!found.length&&!controller.signal.aborted)found=await findVenues(text,{token,signal:controller.signal});if(controller.signal.aborted)return;const ranked=rankVenues(found,text);setVenueHits({busy:false,items:ranked.slice(0,8),error:''});}catch(failure){if(!controller.signal.aborted)setVenueHits({busy:false,items:[],error:failure.message||''});}},400);
  return()=>{clearTimeout(timer);controller.abort();};
 },[venueQuery,place,path,token]);
 const pickVenue=item=>{const fields=Object.fromEntries(venueSelectionChanges(item).map(change=>[change.path.replace('event.venue.',''),change.value]));const parts=venueAddressParts(item);if(parts.street&&!fields.address)fields.address=parts.street;if(parts.city&&!fields.city)fields.city=parts.city;if(parts.postalCode&&!fields.postalCode)fields.postalCode=parts.postalCode;const {name,...rest}=fields;setPlace(rest);setValue(name||item.name||'');setVenueQuery(name||item.name||'');};

 const locked=!field||ELSEWHERE.has(path)||path.startsWith('customer.');
 const list=field&&field.type in LISTS,canAdd=list&&LISTS[field.type],move=(index,by)=>setValue(items=>{const next=[...items],to=index+by;if(to<0||to>=next.length)return items;[next[index],next[to]]=[next[to],next[index]];return next;});
 const clean=()=>path==='event.venue.postalCode'&&typeof value==='string'&&value.trim()?value.replace(/\s+/g,'').toUpperCase().replace(/^([A-Z]\d[A-Z])(\d[A-Z]\d)$/,'$1 $2'):list?value.filter(item=>typeof item==='string'?item.trim():Object.values(item).some(text=>String(text).trim())):typeof value==='string'&&!value.trim()?null:value;
 const isTime=TIME_PATHS.includes(path);
 const save=async(next,acknowledgeReset=false)=>{setBusy(true);setError('');try{if(isTime){const cleared=next===null||range.start===null;await onSave('event.startTime',cleared?null:toText(range.start),acknowledgeReset);await onSave('event.endTime',cleared||range.end===null?null:toText(range.end),acknowledgeReset);onClose();return;}await onSave(path,next,acknowledgeReset,place||undefined);if(path==='event.type'&&next==='other')await onSave('event.title',title.trim(),false);onClose();}catch(e){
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
 const MAX_FILE=10*1024*1024; // Matches booking uploads.
 const upload=async files=>{
  const allowed=path.endsWith('photos')?/\.(jpe?g|png|webp)$/i:/\.(pdf|docx?|txt)$/i,wrongType=files.filter(file=>!allowed.test(file.name));files=files.filter(file=>allowed.test(file.name));
  if(wrongType.length){setError(tr(`Not accepted: ${wrongType.map(file=>file.name).join(', ')}. Use ${path.endsWith('photos')?'JPG, PNG or WEBP':'PDF, DOC, DOCX or TXT'}.`,`غير مقبول: ${wrongType.map(file=>file.name).join('، ')}`));if(!files.length)return;}
  const tooBig=files.filter(file=>file.size>MAX_FILE);files=files.filter(file=>file.size<=MAX_FILE);
  if(tooBig.length){setError(tr(`Files can be at most 10 MB: ${tooBig.map(file=>file.name).join(', ')}`,`الحد الأقصى للملف 10 ميغابايت: ${tooBig.map(file=>file.name).join('، ')}`));if(!files.length)return;}
  const kind=path.endsWith('photos')?'photo':'file';setUploading(true);if(!tooBig.length&&!wrongType.length)setError('');
  try{for(const file of files){const saved=await uploadEventFile(file,kind,token);setValue(items=>[...items,{url:saved.url,name:saved.name||file.name,comment:'',size:saved.size||file.size,...(saved.sha256?{sha256:saved.sha256}:{})}]);}}
  catch(e){setError(e.message);}finally{setUploading(false);}
 };
 const set=(index,patch)=>setValue(items=>items.map((item,at)=>at===index?(typeof item==='string'?patch:{...item,...patch}):item));
 const row=(item,index)=><li key={index}>
  {['tags','links'].includes(field.type)&&<input type={field.type==='links'?'url':'text'} placeholder={field.type==='links'?'https://':undefined} value={item} aria-label={line.label} maxLength={80} onChange={e=>set(index,e.target.value)}/>}
  {field.type==='attachments'&&(()=>{const photo=path.endsWith('photos'),ext=(String(item.url||'').split('?')[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]||(photo?'img':'file')).toUpperCase();return <span className="atom-editor-thumb" aria-hidden="true">{photo&&/^https:/.test(item.url||'')?<img src={item.url} alt="" loading="lazy"/>:<FileText size={28} strokeWidth={1.4}/>}<FileSize item={item}/><em>{ext}</em></span>;})()}
  {field.type==='attachments'&&<><input value={item.name||''} aria-label={tr('Name','الاسم')} placeholder={tr('Give it a name','أعطه اسماً')} maxLength={160} onChange={e=>set(index,{name:e.target.value})}/><input value={item.comment||''} aria-label={tr('Comment','التعليق')} placeholder={tr('Comment (optional)','تعليق (اختياري)')} maxLength={500} onChange={e=>set(index,{comment:e.target.value})}/></>}
  {field.type==='songs'&&<><input value={item.phase} aria-label={tr('Moment','اللحظة')} placeholder={tr('Moment','اللحظة')} maxLength={80} onChange={e=>set(index,{phase:e.target.value})}/><input value={item.song} aria-label={tr('Song','الأغنية')} placeholder={tr('Song','الأغنية')} maxLength={200} onChange={e=>set(index,{song:e.target.value})}/></>}
  {field.type==='pairs'&&<><input value={item.language} aria-label={tr('Language','اللغة')} placeholder={tr('Language','اللغة')} maxLength={80} onChange={e=>set(index,{language:e.target.value})}/><input value={item.dialect} aria-label={tr('Dialect','اللهجة')} placeholder={tr('Dialect','اللهجة')} maxLength={80} onChange={e=>set(index,{dialect:e.target.value})}/></>}
  {field.type==='attachments'&&/^https:/.test(item.url||'')&&<button type="button" className="atom-editor-preview-btn" aria-pressed={preview===index} aria-label={tr('Preview','معاينة')} title={tr('Preview','معاينة')} onClick={()=>setPreview(preview===index?null:index)}>{tr('Preview','معاينة')}</button>}
  {field.type!=='attachments'&&<><button type="button" onClick={()=>move(index,-1)} disabled={index===0} aria-label={tr('Move up','تحريك لأعلى')}>↑</button>
  <button type="button" onClick={()=>move(index,1)} disabled={index===value.length-1} aria-label={tr('Move down','تحريك لأسفل')}>↓</button></>}
  <button type="button" onClick={()=>setValue(items=>items.filter((_,at)=>at!==index))} aria-label={tr('Delete','حذف')} title={tr('Delete','حذف')}><Trash2 size={16}/></button></li>;
 const control=()=>{
  if(path==='equipment')return <EquipmentRentalPicker line={{label:line.label,items:equipment.map(item=>({key:item.id,equipmentId:item.id,label:item.name,stock:item.availableQuantity??tr('On request','عند الطلب'),value:`× ${value?.find(row=>row.id===item.id)?.quantity||0}`}))}} equipment={equipment} order={{...order,equipment:value||[]}} ar={ar} saving={busy} edit={{onSave:async(_path,next)=>setValue(next)}}/>;
  if(field.type==='multi')return <div className="booking-atom-options" role="group" aria-label={line.label}>{field.options.map(option=><button type="button" key={option} aria-pressed={(value||[]).includes(option)} onClick={()=>setValue(current=>(current||[]).includes(option)?current.filter(item=>item!==option):[...(current||[]),option])}>{optionName(path,option,ar)||option}</button>)}</div>;

  if(path==='event.venue.name')return <div className="atom-editor-venue"><label><span>{tr('Search the map','ابحث في الخريطة')}</span><span className="atom-editor-venue-field"><Search size={16} aria-hidden="true"/><input type="search" autoFocus value={venueQuery} maxLength={160} placeholder={tr('Venue name or address…','اسم المكان أو العنوان…')} onChange={event=>{setVenueQuery(event.target.value);setValue(event.target.value);setPlace(null);}}/></span></label>
   {place?<p className="atom-editor-venue-picked"><MapPin size={18} aria-hidden="true"/><span className="atom-editor-venue-text"><b>{value}</b><span>{[place.address,place.city,place.postalCode].filter(Boolean).join(', ')}</span></span></p>:venueHits.busy?<p className="atom-editor-venue-note">{tr('Searching…','جارٍ البحث…')}</p>:venueHits.items.length?<ul className="atom-editor-venue-list" role="listbox">{venueHits.items.map((item,index)=>{const parts=venueAddressParts(item);return <li key={`${item.sourceId||item.name}-${index}`}><button type="button" role="option" onClick={()=>pickVenue(item)}><MapPin size={17} aria-hidden="true"/><span className="atom-editor-venue-text"><b>{item.name}</b><span>{[parts.street,parts.cityProvince].filter(Boolean).join(', ')}</span></span></button></li>;})}</ul>:venueQuery.trim().length>=3?<p className="atom-editor-venue-note">{venueHits.error||tr('No places found. You can still keep the name you typed.','لا نتائج. يمكنك الاحتفاظ بالاسم الذي كتبته.')}</p>:<p className="atom-editor-venue-note">{tr('Type at least 3 letters to search places on the map.','اكتب 3 أحرف على الأقل للبحث عن الأماكن في الخريطة.')}</p>}</div>;
  if(path==='event.type')return <EventTypeColumn ar={ar} value={value} onChange={setValue} disabled={busy}/>;
  if(['music.languagePairs','music.genres','music.suggestedSongs','music.favouriteSongs','music.favouriteArtists'].includes(path))return <DjBookingForm ar={ar} onlyField={path} ctx={{order:{...order,music:{...order.music,[path.split('.')[1]]:value}},draftEditable:!busy,cloudReady:true,token,draftId:'booking-edit',setField:(key,next)=>{if(key===path)setValue(next);return true;}}}/>;
  if(path==='music.additionalServices'){const services=customServiceOfferings(serviceCatalog),ids=[...new Set([...services.map(row=>row.id),...(value||[])])];return <div className="booking-atom-options" role="group" aria-label={line.label}>{ids.map(id=>{const service=services.find(row=>row.id===id),selected=(value||[]).includes(id);return <button type="button" key={id} disabled={busy||(!selected&&!service)} aria-pressed={selected} onClick={()=>setValue(current=>selected?current.filter(item=>item!==id):[...current,id])}>{(ar&&service?.nameAr)||service?.name||id}</button>;})}</div>;}
  if(field.type==='tags')return <TagInput label={line.label} values={value||[]} onChange={setValue} ar={ar} disabled={busy} max={40}/>;
  if(path==='event.date')return <BookingDatePicker value={value||''} onChange={setValue} ar={ar} disabled={busy}/>;
  if(isTime){
   const ends=range.start===null?[]:Array.from({length:47},(_,i)=>range.start+30*(i+1));
   return <div className="atom-editor-time"><label><span>{tr('Start time','وقت البدء')}</span><select value={range.start??''} onChange={event=>{const start=event.target.value===''?null:Number(event.target.value);setRange(current=>({start,end:start===null||current.end===null||current.start===null?null:current.end+(start-current.start)}));}}><option value="">{tr('Not set','غير محدد')}</option>{START_SLOTS.map(slot=><option key={slot} value={slot}>{clock(slot,ar)}</option>)}</select></label>
    <label><span>{tr('End time','وقت الانتهاء')}</span><select value={range.end??''} disabled={range.start===null} onChange={event=>setRange(current=>({...current,end:event.target.value===''?null:Number(event.target.value)}))}><option value="">{tr('Choose end time','اختر وقت الانتهاء')}</option>{ends.map(slot=><option key={slot} value={slot}>{clock(slot,ar)}{slot>=1440?tr(' (next day)',' (اليوم التالي)'):''}</option>)}</select></label></div>;
  }
  if(list)return <><ul className={`atom-editor-list${field.type==='attachments'?' is-files':''}`}>{value.map(row)}</ul>{field.type==='attachments'&&preview!==null&&value[preview]&&<div className="atom-editor-preview"><header><b>{value[preview].name}</b><button type="button" aria-label={tr('Close preview','إغلاق المعاينة')} onClick={()=>setPreview(null)}>✕</button></header>{/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(value[preview].url)||path.endsWith('photos')?<img src={value[preview].url} alt={value[preview].name}/>:blobUrl?<object data={`${blobUrl}#toolbar=1&view=FitH`} type="application/pdf" aria-label={value[preview].name}/>:<p>{tr('Opening…','جارٍ الفتح…')}</p>}</div>}
  {canAdd&&<button type="button" onClick={()=>setValue(items=>[...items,LISTS[field.type]()])}>+ {tr('Add','إضافة')}</button>}{field.type==='attachments'&&<label className="atom-editor-upload" onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();const files=[...event.dataTransfer.files];if(files.length&&!uploading&&!busy)upload(files);}}><Upload size={18} strokeWidth={1.6} aria-hidden="true"/><span>{uploading?tr('Uploading…','جارٍ الرفع…'):tr('Drop files here or click to add','أسقط الملفات هنا أو اضغط للإضافة')}</span><small>{path.endsWith('photos')?'JPG · PNG · WEBP':'PDF · DOC · DOCX · TXT'} · {tr('max 10 MB per file','الحد 10 ميغابايت للملف')} · {value.length} / {path.endsWith('photos')?10:5} {path.endsWith('photos')?tr('photos','صور'):tr('documents','مستندات')}</small><input type="file" multiple disabled={uploading||busy} accept={path.endsWith('photos')?'image/jpeg,image/png,image/webp':'.pdf,.doc,.docx,.txt'} onChange={event=>{const files=[...event.target.files];event.target.value='';if(files.length)upload(files);}}/></label>}</>;
  if(field.type==='boolean')return <div className="booking-atom-options" role="group" aria-label={line.label}>{[[true,tr('Yes','نعم')],[false,tr('No','لا')]].map(([choice,label])=><button type="button" key={String(choice)} aria-pressed={value===choice} onClick={()=>setValue(choice)}>{label}</button>)}</div>;
  if(field.options)return <div className="booking-atom-options" role="group" aria-label={line.label}>{field.options.map(option=><button type="button" key={option} aria-pressed={value===option} onClick={()=>setValue(option)}>{optionName(path,option,ar)||option}</button>)}</div>;
  if(field.type==='textarea')return <textarea rows={4} value={value??''} maxLength={field.max||2000} onChange={e=>setValue(e.target.value)}/>;
  if(field.type==='number')return <input type="number" min="0" max={field.max} value={value??''} onChange={e=>setValue(e.target.value===''?null:Number(e.target.value))}/>;
  return <input type={['date','time','tel','email'].includes(field.type)?field.type:'text'} value={value??''} maxLength={field.max||200} onChange={e=>setValue(e.target.value)}/>;
 };
 const next=locked?null:isTime?'range':clean(),needsTitle=path==='event.type'&&next==='other'&&!title.trim(),invalid=!locked&&(isTime?(range.start!==null)!==(range.end!==null):needsTitle||(next!==null&&!(list&&!next.length)&&(!validValue(field,next)||path==='event.venue.postalCode'&&!validPostalCode(next))));
 const applyLatest=useRef(null);applyLatest.current=()=>{if(!invalid&&!busy&&!uploading)save(next);};
 return <dialog ref={dialog} className="atom-editor booking-field-dialog" data-field={path} onClose={onClose} dir={ar?'rtl':'ltr'} aria-labelledby="atom-editor-title">
  <div className="atom-editor-form">
   <header className="booking-field-heading"><div><small>{tr('Booking details','تفاصيل الحجز')}</small><h3 id="atom-editor-title">{line.label}</h3></div><button type="button" className="booking-field-close" onClick={onClose} aria-label={tr('Close','إغلاق')}><X size={18}/></button></header>
   {staged&&!locked&&<p className="booking-field-hint">{tr('Apply your changes here, then click Update booking to submit all pending edits together.','طبّق التعديلات هنا، ثم اضغط تحديث الحجز لإرسال جميع التعديلات المعلّقة معاً.')}</p>}
   {locked?<p>{path==='event.venue.country'?tr('The country is always Canada.','الدولة هي كندا دائماً.'):path.startsWith('customer.')?tr('Personal info can only be edited from the Personal info tab.','يمكن تعديل المعلومات الشخصية من تبويب «المعلومات الشخصية» فقط.'):tr('Choose the venue to update its map details.','اختر المكان لتحديث بيانات الخريطة.')}</p>:control()}
   {!locked&&path==='event.type'&&value==='other'&&<label className="atom-editor-other">{tr('Your event type','نوع مناسبتك')}<input value={title} maxLength={200} required autoFocus placeholder={tr('e.g. Community gathering','مثال: تجمّع مجتمعي')} onChange={e=>setTitle(e.target.value)}/></label>}
   {invalid&&!needsTitle&&<p role="alert">{tr('That value is not valid for this detail.','هذه القيمة غير صالحة.')}</p>}
   {error&&<p role="alert">{error}</p>}
   <div className="atom-editor-actions">
    {!locked&&<button type="button" className="atom-editor-apply" onPointerDown={event=>{event.preventDefault();document.activeElement?.blur();setTimeout(()=>applyLatest.current?.(),0);}} onClick={event=>{if(event.detail===0){document.activeElement?.blur();setTimeout(()=>applyLatest.current?.(),0);}}} disabled={busy||uploading||invalid}>{busy?tr('Saving…','جارٍ الحفظ…'):staged?tr('Apply change','تطبيق التعديل'):tr('Save','حفظ')}</button>}
    {!locked&&<button type="button" disabled={busy} onClick={()=>save(isTime?null:blank(field))}>{tr('Clear','مسح')}</button>}
    <button type="button" onClick={onClose}>{tr('Cancel','إلغاء')}</button>
   </div>
  </div>
 </dialog>;
}
