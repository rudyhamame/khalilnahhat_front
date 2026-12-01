import {useCallback,useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,ExternalLink,FileText,Paperclip,Pencil,Trash2,X} from 'lucide-react';
import AtomEditor from './AtomEditor';
import {confirmDeletion} from '../lib/confirmDeletion';
import {apiRequest,apiBaseUrl} from '../lib/api';
import './bookingFiles.css';

// A centered preview of one shared file: images as pictures, PDFs in the viewer (fetched as a blob so a "download" header cannot block it).
function FilePreview({file,url,ar,onClose}){
 const dialog=useRef(null),[blob,setBlob]=useState(''),[failed,setFailed]=useState(false),image=/\.(png|jpe?g|gif|webp|avif)$/i.test(file.name||'')||String(file.mimeType||file.contentType||'').startsWith('image/');
 useEffect(()=>{dialog.current?.showModal();},[]);
 useEffect(()=>{if(image)return;let alive=true,made='';fetch(url).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(buffer=>{if(alive){made=URL.createObjectURL(new Blob([buffer],{type:'application/pdf'}));setBlob(made);}}).catch(()=>{if(alive)setFailed(true);});return()=>{alive=false;if(made)URL.revokeObjectURL(made);};},[url,image]);
 return <dialog ref={dialog} className="bf-preview" onClose={onClose} onClick={event=>{if(event.target===dialog.current)onClose();}} aria-label={file.name}>
  <header><b>{file.name}</b><a href={url} target="_blank" rel="noopener noreferrer" title={ar?'فتح في تبويب جديد':'Open in a new tab'}><ExternalLink size={15} aria-hidden="true"/></a><button type="button" onClick={onClose} aria-label={ar?'إغلاق':'Close'}><X size={16}/></button></header>
  {image?<img src={url} alt={file.name}/>:blob?<object data={`${blob}#toolbar=1&view=FitH`} type="application/pdf" aria-label={file.name}/>:<p>{failed?(ar?'تعذرت المعاينة. افتح الملف في تبويب جديد.':'This file cannot be previewed. Open it in a new tab.'):(ar?'جارٍ الفتح…':'Opening…')}</p>}
 </dialog>;
}
function BookingFilesCarousel({children,label,ar=false,photos=false}){
 const rail=useRef(null),drag=useRef(null),moved=useRef(false);
 useEffect(()=>{const el=rail.current;const wheel=event=>{if(event.ctrlKey||el.scrollWidth<=el.clientWidth||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;const before=el.scrollLeft;el.scrollLeft+=(ar?-1:1)*event.deltaY*(event.deltaMode===1?20:1);if(before!==el.scrollLeft)event.preventDefault();};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[ar]);
 const slide=direction=>rail.current?.scrollBy({left:direction*(ar?-1:1)*rail.current.clientWidth*.8,behavior:'smooth'});
 return <div className="booking-photos-carousel">
  <div className="booking-photos-nav"><button type="button" aria-label={photos?(ar?'الصورة السابقة':'Previous photos'):(ar?'الملفات السابقة':'Previous files')} onClick={()=>slide(-1)}><ChevronLeft size={18}/></button><button type="button" aria-label={photos?(ar?'الصورة التالية':'Next photos'):(ar?'الملفات التالية':'Next files')} onClick={()=>slide(1)}><ChevronRight size={18}/></button></div>
  <ul className="booking-files-cards booking-photos-track" ref={rail} tabIndex={0} aria-label={label} onKeyDown={event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();rail.current.scrollBy({left:(event.key==='ArrowRight'?1:-1)*220,behavior:'smooth'});}}} onPointerDown={event=>{if(event.pointerType==='mouse'&&event.button===0){moved.current=false;drag.current={x:event.clientX,left:rail.current.scrollLeft};}}} onPointerMove={event=>{const state=drag.current;if(!state)return;const delta=event.clientX-state.x;if(Math.abs(delta)>5){moved.current=true;rail.current.setPointerCapture(event.pointerId);rail.current.scrollLeft=state.left-delta;event.preventDefault();}}} onPointerUp={event=>{drag.current=null;if(rail.current.hasPointerCapture(event.pointerId))rail.current.releasePointerCapture(event.pointerId);}} onPointerCancel={()=>{drag.current=null;}} onDragStart={event=>event.preventDefault()} onClickCapture={event=>{if(moved.current){event.preventDefault();event.stopPropagation();moved.current=false;}}}>
   {children}
  </ul>
 </div>;
}
const size=bytes=>bytes>=1048576?`${(bytes/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(bytes/1024))} KB`;
// The files shared with one booking. The admin uploads and removes them; the client only views them. Both read through owner-scoped routes.
export default function BookingFiles({requestId,token,admin=false,ar=false,order=null,edit=null}){
 const tr=(en,arabic)=>ar?arabic:en,[editing,setEditing]=useState(null),[viewing,setViewing]=useState(null),[thumbs,setThumbs]=useState({}),[items,setItems]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),input=useRef(null);
 const load=useCallback(()=>(admin?apiRequest(`/admin/service-requests/${encodeURIComponent(requestId)}/files`,{token}):apiRequest('/documents/mine',{token}).then(r=>({items:r.items.filter(file=>file.requestId===requestId)})))
  .then(r=>setItems(r.items)).catch(e=>setError(e.message)),[admin,requestId,token]);
 useEffect(()=>{load();},[load]);
 const isImage=file=>/\.(png|jpe?g|gif|webp|avif)$/i.test(file.name||'')||String(file.mimeType||file.contentType||'').startsWith('image/');
 // Photos shared by Echo show as pictures: ask for each image's link once the list is in.
 useEffect(()=>{if(!items)return;let alive=true;(async()=>{for(const file of items.filter(isImage)){if(!alive)return;try{const {url}=await apiRequest(admin?`/admin/storage/${file.id}/download`:`/documents/${file.id}/download`,{token});if(alive)setThumbs(current=>({...current,[file.id]:url}));}catch{/* The card keeps its file icon. */}}})();return()=>{alive=false;};},[items,admin,token]);
 const open=async file=>{try{const {url}=await apiRequest(admin?`/admin/storage/${file.id}/download`:`/documents/${file.id}/download`,{token});setViewing({file,url});}catch(e){setError(e.message);}};
 const upload=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;
  if(!/\.(jpe?g|png|webp|pdf|docx?|txt)$/i.test(file.name)){setError(tr('Not accepted. Use JPG, PNG, WEBP, PDF, DOC, DOCX or TXT.','غير مقبول. استخدم JPG أو PNG أو WEBP أو PDF أو DOC أو DOCX أو TXT.'));return;}
  if(file.size>50*1024*1024){setError(tr('Files can be at most 50 MB.','الحد الأقصى للملف 50 م.ب.'));return;}setBusy(true);setError('');
  try{const body=new FormData();body.append('file',file);
   const response=await fetch(`${apiBaseUrl}/admin/service-requests/${encodeURIComponent(requestId)}/files`,{method:'POST',headers:{Authorization:`Bearer ${token}`},body});
   const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.message||tr('Upload failed.','فشل الرفع.'));await load();}
  catch(e){setError(e.message);}finally{setBusy(false);}};
 const remove=async file=>{if(!await confirmDeletion(tr(`Permanently delete “${file.name}” and its uploaded file?`,`حذف «${file.name}» والملف المرفوع نهائياً؟`)))return;
  try{await apiRequest(`/admin/storage/${file.id}`,{method:'DELETE',token,confirmedDelete:true});await load();}catch(e){setError(e.message);}};
  return <section className="booking-files" aria-label={tr('Files','الملفات')}>
  {order&&[['references.photos',tr('Inspiration photos','صور الإلهام'),tr('No inspiration photos yet.','لا توجد صور إلهام بعد.')],['references.files',tr('Event documents','مستندات المناسبة'),tr('No event documents yet.','لا توجد مستندات مناسبة بعد.')]].map(([key,title,empty])=>{
   const list=order.references?.[key.split('.')[1]]||[],photo=key.endsWith('photos');
   return <section className="booking-files-refs" key={key} aria-label={title}>
    <header><h4>{title}<small>{list.length} / {photo?10:5}</small></h4><span className="booking-files-types">{photo?'JPG · PNG · WEBP':'PDF · DOC · DOCX · TXT'} · {tr('max 10 MB','الحد 10 م.ب')}</span>{edit&&<button type="button" onClick={()=>setEditing({key,label:title})}><Pencil size={13} aria-hidden="true"/>{tr('Manage','إدارة')}</button>}</header>
    {!list.length?<p className="booking-files-empty">{empty}</p>:<BookingFilesCarousel label={title} photos={photo} ar={ar}>{list.map((item,index)=>{const url=/^https:/.test(item.url||'')?item.url:'',ext=(String(item.url||'').split('?')[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]||(photo?'img':'file')).toUpperCase();
     return <li key={`${item.url}:${index}`}><a href={url||undefined} target="_blank" rel="noopener noreferrer">{photo&&url?<img src={url} alt="" loading="lazy"/>:<span className="booking-files-doc"><FileText size={26} strokeWidth={1.4}/><em>{ext}</em></span>}<span className="booking-files-cap"><strong dir="auto">{item.name||tr('File','ملف')}</strong>{item.comment&&<small dir="auto">{item.comment}</small>}{Number(item.size)>0&&<small>{size(item.size)}</small>}</span></a></li>;})}</BookingFilesCarousel>}
   </section>;})}
  <section className="booking-files-refs" aria-label={tr('Files from Echo','ملفات من إيكو')}>
   <header><h4>{tr('Files from Echo','ملفات من إيكو')}{items&&<small>{items.length}</small>}</h4><span className="booking-files-types">JPG · PNG · WEBP · PDF · DOC · DOCX · TXT · {tr('max 50 MB','الحد 50 م.ب')}</span>{admin&&<><input ref={input} type="file" hidden accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.txt" onChange={upload}/><button type="button" disabled={busy} onClick={()=>input.current?.click()}><Paperclip size={13} aria-hidden="true"/>{busy?tr('Uploading…','جارٍ الرفع…'):tr('Share a file','مشاركة ملف')}</button></>}</header>
   {items===null?<p className="booking-files-empty">{tr('Loading…','جارٍ التحميل…')}</p>:!items.length?<p className="booking-files-empty">{tr('No files shared with this booking yet.','لا توجد ملفات مشاركة مع هذا الحجز بعد.')}</p>
    :<BookingFilesCarousel label={tr('Files from Echo','ملفات من إيكو')} ar={ar}>{items.map(file=>{const ext=(String(file.name||'').match(/\.([a-z0-9]{2,5})$/i)?.[1]||'file').toUpperCase();return <li key={file.id}><a href="#open" onClick={event=>{event.preventDefault();open(file);}}>{thumbs[file.id]?<img src={thumbs[file.id]} alt="" loading="lazy"/>:<span className="booking-files-doc"><FileText size={34} strokeWidth={1.4}/><em>{ext}</em></span>}<span className="booking-files-cap"><strong dir="auto">{file.name}</strong><small>{size(file.bytes)} · {new Date(file.createdAt).toLocaleDateString(ar?'ar':'en-CA')}</small></span></a>{admin&&<button type="button" className="booking-files-remove" onClick={()=>remove(file)} aria-label={tr('Remove','إزالة')} title={tr('Remove','إزالة')}><Trash2 size={14} aria-hidden="true"/></button>}</li>;})}</BookingFilesCarousel>}
  </section>
  {error&&<p role="alert">{error}</p>}
  {viewing&&<FilePreview file={viewing.file} url={viewing.url} ar={ar} onClose={()=>setViewing(null)}/>}
  {editing&&order&&edit&&<AtomEditor key={editing.key} line={editing} order={order} ar={ar} token={edit.token} staged={edit.staged} onSave={edit.onSave} onClose={()=>setEditing(null)}/>}
 </section>;
}
