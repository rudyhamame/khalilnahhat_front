import {compareReelOrder,moveReel} from '../lib/reelOrder';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowUp,ArrowDown,Clapperboard,Eye,Pencil,Plus,Trash2,X} from 'lucide-react';
import {apiRequest} from '../lib/api';
import {instagramReelUrl} from '../lib/instagramReel';
import {InstagramReelEditor,GalleryAssetEditor} from './GalleryDialogs';
import InstagramReel from './InstagramReel';
import './galleryAdmin.css';
import './reelsAdmin.css';

export default function ReelsAdmin({token}) {
  const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [editor,setEditor]=useState(null),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[search,setSearch]=useState('');
  const [ordering,setOrdering]=useState(false),[draftOrder,setDraftOrder]=useState([]);
  const generation=useRef(0),viewer=useRef(null);
  const load=useCallback(async()=>{
    const version=++generation.current;
    try {
      const result=await apiRequest('/content/media/admin',{token});
      if(version===generation.current){setItems((result.items||[]).filter(item=>item.kind==='video'&&(item.reel||instagramReelUrl(item.mediaUrl))).sort(compareReelOrder));setError('');}
    } catch(e){if(version===generation.current)setError(e.message||'Could not load Reels.');}
    finally{if(version===generation.current)setLoading(false);}
  },[token]);
  useEffect(()=>{const counter=generation;load();return()=>{counter.current++;};},[load]);
  useEffect(()=>{const node=viewer.current;if(preview&&!node.open)node.showModal();else if(!preview&&node.open)node.close();},[preview]);
  const save=async draft=>{
    if(editor.id)await apiRequest('/content/media/'+editor.id,{method:'PATCH',token,body:{title:draft.title,isPublished:draft.isPublished,...(draft.instagramUrl?{mediaUrl:draft.instagramUrl,reel:true}:{})}});
    else await apiRequest('/admin/reels',{method:'POST',token,body:draft});
    setEditor(null);await load();
  };
  const remove=async item=>{
    setBusy(true);
    try{await apiRequest('/content/media/'+item.id,{method:'DELETE',token,deleteMessage:`Delete “${item.title}” from the website permanently? The original Instagram Reel will remain on Instagram.`});await load();}
    catch(e){if(!e.cancelled)setError(e.message||'Could not delete Reel.');}finally{setBusy(false);}
  };
  const finishOrder=async()=>{
    if(busy)return;
    if(draftOrder.every((item,index)=>item.id===items[index]?.id)){setOrdering(false);return;}
    setBusy(true);setError('');
    try{await apiRequest('/admin/reels/order',{method:'POST',token,body:{ids:draftOrder.map(item=>item.id),previousIds:items.map(item=>item.id)}});setItems(draftOrder.map((item,index)=>({...item,reelOrder:index})));setOrdering(false);}
    catch(e){setError(e.message||'Could not save Reel order.');}finally{setBusy(false);}
  };
  const shown=(ordering?draftOrder:items).filter(item=>item.title.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="reels-admin" aria-label="Reels">
    <header className="reels-admin-head"><div><h1>Reels</h1><p>Share public Instagram Reels on the Music page.</p></div><div className="reels-admin-head-actions"><button type="button" disabled={busy||loading||items.length<2} aria-pressed={ordering} onClick={()=>{if(ordering){void finishOrder();return;}setSearch('');setDraftOrder(items);setOrdering(true);}}><ArrowUp size={16}/><ArrowDown size={16}/>{ordering?(busy?'Saving…':'Done'):'Change Order'}</button>{ordering&&<button type="button" disabled={busy} onClick={()=>setOrdering(false)}>Cancel</button>}<button type="button" disabled={busy||ordering} onClick={()=>setEditor({})}><Plus size={17}/>Add Reel</button></div></header>
    <div className="reels-admin-toolbar"><label><span>Search Reels</span><input type="search" disabled={ordering} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by title"/></label><span>{items.length} Reel{items.length===1?'':'s'}</span></div>
    {error&&<p className="gallery-error" role="alert">{error}<button type="button" disabled={busy||ordering} onClick={load}>Retry</button></p>}
    {loading?<p role="status">Loading Reels…</p>:shown.length?<ul className="reels-admin-list">{shown.map((item,index)=><li key={item.id}>
      {ordering&&<div className="reels-admin-order"><button type="button" disabled={busy||index===0} onClick={()=>setDraftOrder(rows=>moveReel(rows,item.id,-1))} aria-label={`Move ${item.title} up`}><ArrowUp size={18}/></button><button type="button" disabled={busy||index===shown.length-1} onClick={()=>setDraftOrder(rows=>moveReel(rows,item.id,1))} aria-label={`Move ${item.title} down`}><ArrowDown size={18}/></button></div>}
      <div className="reels-admin-art"><Clapperboard size={24}/></div><div className="reels-admin-info"><h2>{item.title}</h2><span className={`reels-admin-status${item.isPublished!==false&&item.reel?' is-published':''}`}>{item.isPublished!==false&&item.reel?'Published':'Hidden'}</span><small>{instagramReelUrl(item.mediaUrl)?'Instagram Reel':'Gallery video'}</small></div>
      <div className="reels-admin-actions"><button type="button" disabled={busy||ordering} onClick={()=>setPreview(item)} aria-label={`Preview ${item.title}`} title="Preview"><Eye size={17}/></button><button type="button" disabled={busy||ordering} onClick={()=>setEditor(item)} aria-label={`Edit ${item.title}`} title="Edit"><Pencil size={17}/></button><button type="button" disabled={busy||ordering} onClick={()=>remove(item)} aria-label={`Delete ${item.title}`} title="Delete"><Trash2 size={17}/></button></div>
    </li>)}</ul>:<div className="reels-admin-empty"><Clapperboard size={34}/><h2>{items.length?'No matching Reels':'No Reels yet'}</h2><p>{items.length?'Try another title.':'Add a public Instagram Reel link to get started.'}</p></div>}
    {editor&&(editor.id&&!instagramReelUrl(editor.mediaUrl)?<GalleryAssetEditor item={editor} albums={[]} onSave={(_,draft)=>save(draft)} onClose={()=>setEditor(null)}/>:<InstagramReelEditor item={editor.id?editor:null} onSave={save} onClose={()=>setEditor(null)}/>)}
    <dialog ref={viewer} className="gallery-viewer reels-admin-viewer" aria-label={preview?.title||'Reel preview'} onClose={()=>setPreview(null)} onClick={e=>{if(e.target===viewer.current)setPreview(null);}}>{preview&&<><header><strong>{preview.title}</strong><button type="button" onClick={()=>setPreview(null)} aria-label="Close preview"><X size={20}/></button></header><div className="gallery-stage">{instagramReelUrl(preview.mediaUrl)?<InstagramReel url={preview.mediaUrl} title={preview.title}/>:<video src={preview.mediaUrl} controls autoPlay playsInline/>}</div></>}</dialog>
  </section>;
}
