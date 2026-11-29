import {useState} from 'react';
import {Check,Plus,Search,X} from 'lucide-react';
import './musicGenrePicker.css';
export default function MusicGenrePicker({cards=[],value=[],onChange,ar=false,disabled=false}){
 const [query,setQuery]=useState(''),tr=(en,arabic)=>ar?arabic:en,needle=query.trim().toLowerCase();
 const shown=cards.filter(card=>!needle||`${card.name} ${card.description||''}`.toLowerCase().includes(needle));
 const exact=cards.find(card=>card.name.toLowerCase()===needle),addition=exact?.name||query.trim();
 const addable=addition&&addition.length<=80&&value.length<40&&!value.some(name=>name.toLowerCase()===addition.toLowerCase());
 const add=()=>{if(!disabled&&addable){onChange([...value,addition]);setQuery('');}};
 const toggle=name=>onChange(value.some(item=>item.toLowerCase()===name.toLowerCase())?value.filter(item=>item.toLowerCase()!==name.toLowerCase()):[...value,name]);
 return <div className="music-genre-picker" dir={ar?'rtl':'ltr'}>
  <div className="music-genre-picker-summary"><strong>{tr('Choose your music genres','اختر أنواع الموسيقى')}</strong><span role="status">{value.length} {tr('selected','محدد')}</span></div>
  {value.length>0&&<div className="music-genre-selected" aria-label={tr('Selected genres','الأنواع المحددة')}>{value.map(name=><button type="button" key={name} disabled={disabled} onClick={()=>toggle(name)} aria-label={`${tr('Remove','إزالة')} ${name}`}><Check size={12}/><span>{name}</span><X size={12}/></button>)}</div>}
  <div className="music-genre-search"><Search size={17} aria-hidden="true"/><input type="search" value={query} disabled={disabled} placeholder={tr('Search or add a genre…','ابحث عن نوع أو أضفه…')} aria-label={tr('Search music genres','ابحث عن نوع موسيقي')} maxLength={80} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();add();}}}/>{addable&&<button type="button" disabled={disabled} onClick={add}><Plus size={14}/>{tr('Add','إضافة')}</button>}</div>
  <p className="music-genre-hint">{tr('Click a genre to add it. Select as many as you like, or type your own and press Enter.','اضغط على النوع لإضافته. اختر ما تشاء أو اكتب نوعاً واضغط Enter.')}</p>
  <div className="music-genre-options" role="group" aria-label={tr('Music genres','الأنواع الموسيقية')}>{shown.map(card=>{const chosen=value.some(name=>name.toLowerCase()===card.name.toLowerCase());return <button type="button" key={card.id||card.name} disabled={disabled||!chosen&&value.length>=40} aria-pressed={chosen} onClick={()=>toggle(card.name)}><span className="music-genre-option-title"><strong>{card.name}</strong>{chosen?<Check size={16}/>:<Plus size={16}/>}</span>{card.description&&<span className="music-genre-description">{card.description}</span>}</button>;})}</div>
  {!shown.length&&<p className="music-genre-hint" role="status">{tr('No matching genres. Type a name above to add your own.','لا توجد أنواع مطابقة. اكتب اسماً في الأعلى لإضافة نوعك.')}</p>}
 </div>;
}
