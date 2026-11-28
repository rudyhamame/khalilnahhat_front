import {useRef} from 'react';
import {ChevronLeft,ChevronRight,FileText} from 'lucide-react';
import './musicPreferenceValue.css';

const safeLink=value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}};
const hostOf=href=>{try{return new URL(href).hostname.replace(/^www\./,'');}catch{return href;}};
// Uploaded files (photos, event documents) and photo links are shown as hyperlinks that open in a new tab.
export default function ReferenceValue({value,path='',ar=false,table=false}){
 const tr=(en,arabic)=>ar?arabic:en,items=Array.isArray(value)?value:[],track=useRef(null);
 if(!items.length)return <span className="music-value-empty">{tr('Not set yet','لم يُحدّد بعد')}</span>;
  if(table&&['references.photos','references.files'].includes(path)){ // a wheel: a row of cards you spin through
  const doc=path==='references.files',slide=direction=>track.current?.scrollBy({left:direction*track.current.clientWidth*.8,behavior:'smooth'});
  return <div className="ref-wheel"><button type="button" className="ref-wheel-nav" aria-label={tr('Previous','السابق')} onClick={event=>{event.stopPropagation();slide(ar?1:-1);}}><ChevronLeft size={16}/></button>
   <ul ref={track} className="ref-wheel-track" aria-label={doc?tr('Event documents','مستندات المناسبة'):tr('Inspiration photos','صور الإلهام')}>{items.map((item,index)=>{const entry=typeof item==='string'?{url:item,name:''}:item,href=safeLink(entry.url),label=entry.name||hostOf(href||String(entry.url||''))||tr('File','ملف');
    const body=<>{doc?<span className="ref-wheel-doc"><FileText size={28} strokeWidth={1.4}/></span>:href?<img src={href} alt={label} loading="lazy"/>:<span className="ref-wheel-doc"><FileText size={28} strokeWidth={1.4}/></span>}<span className="ref-wheel-cap"><b>{index+1}</b><span dir="auto">{label}</span>{entry.comment&&<small dir="auto">{entry.comment}</small>}</span></>;
    return <li key={`${entry.url}:${index}`}>{href?<a href={href} target="_blank" rel="noopener noreferrer" onClick={event=>event.stopPropagation()}>{body}</a>:<div>{body}</div>}</li>;})}</ul>
   <button type="button" className="ref-wheel-nav" aria-label={tr('Next','التالي')} onClick={event=>{event.stopPropagation();slide(ar?-1:1);}}><ChevronRight size={16}/></button></div>;
 }
 if(table){
  const rows=items.map(item=>{const entry=typeof item==='string'?{url:item,name:''}:item,href=safeLink(entry.url);return {href,label:entry.name||hostOf(href||String(entry.url||''))||tr('File','ملف'),comment:entry.comment||''};}),comments=rows.some(row=>row.comment);
  return <table className="mini-table"><thead><tr><th className="mini-num">#</th><th>{path==='references.images'?tr('Link','الرابط'):path==='references.files'?tr('Document','المستند'):tr('Photo','الصورة')}</th>{comments&&<th>{tr('Comment','التعليق')}</th>}</tr></thead><tbody>{rows.map((row,index)=><tr key={index}><td className="mini-num">{index+1}</td><td dir="auto">{row.href?<a href={row.href} target="_blank" rel="noopener noreferrer" onClick={event=>event.stopPropagation()}>{row.label}<span className="music-link-arrow" aria-hidden="true"> ↗</span></a>:row.label}</td>{comments&&<td dir="auto">{row.comment||'—'}</td>}</tr>)}</tbody></table>;
 }
 return <span className="music-value-list reference-links" role="list">{items.map((item,index)=>{
  const entry=typeof item==='string'?{url:item,name:''}:item,href=safeLink(entry.url);
  const label=entry.name||hostOf(href||String(entry.url||''))||tr('File','ملف');
  const numbered=['references.photos','references.files'].includes(path),kind=path==='references.files'?tr('Document','المستند'):tr('Photo','الصورة');
  return <span role="listitem" key={`${entry.url}:${index}`} dir="auto">{numbered&&<b className="reference-number" aria-label={`${kind} ${index+1}`}>{index+1}.</b>}{href?<a href={href} target="_blank" rel="noopener noreferrer" onClick={event=>event.stopPropagation()}>{label}<span className="music-link-arrow" aria-hidden="true"> ↗</span></a>:label}{entry.comment&&<small className="reference-comment"> — {entry.comment}</small>}</span>;
 })}</span>;
}
