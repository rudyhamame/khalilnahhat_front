import {useCallback,useEffect,useRef,useState} from 'react';
import {Plus,Pencil,Trash2,Search,RefreshCw,X} from 'lucide-react';
import {apiRequest} from '../lib/api';
import {fieldCode} from '../lib/bookingAtoms.mjs';
import {serviceIcon,serviceIconOptions} from '../lib/serviceIcons';
import {notifyServiceCatalogChanged,serviceOfferingAtom,serviceOfferingSections} from '../lib/serviceOfferings';
import './offeredServices.css';

const initial=item=>({name:item?.name||'',nameAr:item?.nameAr||'',description:item?.description||'',descriptionAr:item?.descriptionAr||'',icon:item?.icon||'sparkles',imageUrl:item?.imageUrl||'',hasBookingDetails:item?.hasBookingDetails===true,isActive:item?.isActive!==false,sortOrder:item?.sortOrder??0});
export function ServiceEditor({item,onClose,onSave}){
 const [draft,setDraft]=useState(()=>initial(item)),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const dialog=useRef(null);
 useEffect(()=>{const node=dialog.current,previous=document.activeElement;node.showModal();return()=>{node.close();previous?.focus?.();};},[]);
 const set=(key,value)=>setDraft(current=>({...current,[key]:value}));
 const submit=async event=>{event.preventDefault();setBusy(true);setError('');try{await onSave({...draft,name:draft.name.trim()});}catch(e){setError(e.message||'Could not save service.');}finally{setBusy(false);}};
 return <dialog ref={dialog} className="offering-editor" aria-labelledby="service-editor-title" onCancel={event=>{event.preventDefault();if(!busy)onClose();}}>
  <header><h2 id="service-editor-title">{item?.id?'Edit service':'Add service'}</h2><button type="button" disabled={busy} onClick={onClose} aria-label="Close service editor"><X size={20}/></button></header>
  <form onSubmit={submit}>{error&&<p className="offering-error" role="alert">{error}</p>}<fieldset disabled={busy}>
   <label>Service name<input autoFocus required maxLength={160} value={draft.name} onChange={e=>set('name',e.target.value)}/></label>
   <label>Arabic name <small>Optional</small><input dir="rtl" maxLength={160} value={draft.nameAr} onChange={e=>set('nameAr',e.target.value)}/></label>
   <label className="offering-full">Description<textarea rows={3} maxLength={2000} value={draft.description} onChange={e=>set('description',e.target.value)}/></label>
   <label className="offering-full">Arabic description <small>Optional</small><textarea dir="rtl" rows={3} maxLength={2000} value={draft.descriptionAr} onChange={e=>set('descriptionAr',e.target.value)}/></label>
   <label>Icon<select value={draft.icon} onChange={e=>set('icon',e.target.value)}><option value="">Default</option>{Object.entries(serviceIconOptions).map(([id,row])=><option key={id} value={id}>{row.label}</option>)}</select></label>
   <label>Display order<input type="number" min={0} max={10000} step={1} required value={draft.sortOrder} onChange={e=>set('sortOrder',e.target.value===''?'':Number(e.target.value))}/></label>
   <label className="offering-full">Image URL <small>Optional · HTTPS or /echo/ image</small><input maxLength={2048} value={draft.imageUrl} onChange={e=>set('imageUrl',e.target.value)}/></label>
   {!['dj','mc','rental'].includes(item?.id)&&<label className="offering-publish offering-full"><input type="checkbox" checked={draft.hasBookingDetails} onChange={e=>set('hasBookingDetails',e.target.checked)}/><span>Include an optional service details field</span></label>}
   <label className="offering-publish offering-full"><input type="checkbox" checked={draft.isActive} onChange={e=>set('isActive',e.target.checked)}/><span>Published on the Booking page</span></label>
  </fieldset><footer><button type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="offering-primary" type="submit" disabled={busy||!draft.name.trim()}>{busy?'Saving…':'Save service'}</button></footer></form>
 </dialog>;
}
export default function OfferedServicesAdmin({token}){
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[editor,setEditor]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const generation=useRef(0);
 const load=useCallback(async({background=false}={})=>{const version=++generation.current;if(!background)setLoading(true);try{const result=await apiRequest('/admin/services',{token});if(version===generation.current){setItems(result.items||[]);setError('');}}catch(e){if(version===generation.current)setError(e.message||'Could not load services.');}finally{if(version===generation.current)setLoading(false);}},[token]);
 useEffect(()=>{const counter=generation;load();return()=>{counter.current++;};},[load]);
 useEffect(()=>{
  if(editor||busy)return undefined;
  const refresh=()=>{if(!document.hidden)load({background:true});};
  window.addEventListener('focus',refresh);window.addEventListener('echo:setup-catalog-changed',refresh);document.addEventListener('visibilitychange',refresh);
  const timer=setInterval(refresh,60000);
  return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('echo:setup-catalog-changed',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[load,editor,busy]);
 const saved=async draft=>{await apiRequest('/admin/services'+(editor.id?'/'+encodeURIComponent(editor.id):''),{method:editor.id?'PUT':'POST',token,body:draft});notifyServiceCatalogChanged();setEditor(null);setNotice('Service saved. The Booking page now uses the updated service tree.');await load();};
 const remove=async item=>{setBusy(true);setNotice('');try{await apiRequest('/admin/services/'+encodeURIComponent(item.id),{method:'DELETE',token,deleteMessage:`Delete “${item.name}” from the services offered on the website? Existing submitted bookings will keep their saved selections.`});notifyServiceCatalogChanged();setNotice('Service deleted from the website catalogue.');await load();}catch(e){if(!e.cancelled)setError(e.message||'Could not delete service.');}finally{setBusy(false);}};
 const codeOf=item=>fieldCode(serviceOfferingAtom(item.id))||serviceOfferingSections(items.map(row=>({...row,isActive:true}))).find(section=>section.service.id===item.id)?.atoms[0].code||'';
 const shown=items.filter(item=>[item.name,item.nameAr,item.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="offered-services-admin" aria-label="Services">
  <header className="offering-head"><div><h1>Services</h1><p>Manage the services clients can request for their event.</p></div><button className="offering-primary" type="button" disabled={busy||loading} onClick={()=>setEditor({sortOrder:Math.min(10000,Math.max(0,...items.map(item=>item.sortOrder||0))+10)})}><Plus size={17}/>Add service</button></header>
  <div className="offering-toolbar"><label><Search size={17}/><input type="search" placeholder="Search services" aria-label="Search services" value={query} onChange={e=>setQuery(e.target.value)}/></label><button type="button" disabled={busy||loading||Boolean(editor)} onClick={()=>load()} aria-label="Refresh services"><RefreshCw size={16}/>Refresh</button><a href="/admin/echo?tab=data-atom-tree">Data Atoms Booking Tree ↗</a></div>
  {error&&<p className="offering-error" role="alert">{error} <button type="button" onClick={load} disabled={busy||loading}>Retry</button></p>}{notice&&<p className="offering-notice" role="status">{notice}</p>}
  {loading?<p role="status">Loading services…</p>:shown.length?<div className="offering-table-wrap"><table className="offering-table"><thead><tr><th>Service</th><th>Description</th><th>Published</th><th>Booking atom</th><th><span className="offering-sr-only">Actions</span></th></tr></thead><tbody>{shown.map(item=>{const Icon=serviceIcon(item);return <tr key={item.id}>
   <td><div className="offering-name"><span className="offering-art">{item.imageUrl?<img src={item.imageUrl} alt="" loading="lazy"/>:<Icon size={22}/>}</span><div><strong>{item.name}</strong>{item.nameAr&&<small dir="rtl">{item.nameAr}</small>}</div></div></td><td data-label="Description"><span className="offering-description">{item.description||'—'}</span></td>
   <td data-label="Published"><span className={`offering-status${item.isActive?' is-published':''}`}><i aria-hidden="true"/>{item.isActive?'Published':'Hidden'}</span></td><td data-label="Booking atom"><a className="offering-atom" href={'/admin/echo?tab=data-atom-tree#'+codeOf(item)}>{codeOf(item)}</a></td>
   <td className="offering-actions"><button type="button" disabled={busy} onClick={()=>setEditor(item)} aria-label={`Edit ${item.name}`} title="Edit"><Pencil size={17}/></button><button type="button" disabled={busy} onClick={()=>remove(item)} aria-label={`Delete ${item.name}`} title="Delete"><Trash2 size={17}/></button></td>
  </tr>;})}</tbody></table></div>:<div className="offering-empty"><h2>{items.length?'No matching services':'No services yet'}</h2><p>{items.length?'Try another name.':'Add the first service for your clients to discover.'}</p></div>}
  {editor&&<ServiceEditor key={editor.id||'new'} item={editor} onClose={()=>setEditor(null)} onSave={saved}/>}
 </section>;
}
