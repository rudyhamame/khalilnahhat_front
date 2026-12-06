import {useMemo,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {bookingLocale} from '../lib/bookingUiText';
import './slotCalendar.css';

const zone='America/Toronto';
const dayKey=value=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)); // YYYY-MM-DD in Toronto time
const pad=n=>String(n).padStart(2,'0');

// Available meeting times as a calendar: days that have times are marked; picking a day lists its times and durations.
export default function SlotCalendar({slots=[],value='',onChange,ar=false,compact=false}){
 const locale=bookingLocale(ar),L=(en,arabic)=>ar?arabic:en;
 const byDay=useMemo(()=>{const map=new Map();for(const slot of [...slots].sort((a,b)=>new Date(a.start)-new Date(b.start))){const key=dayKey(slot.start);map.set(key,[...(map.get(key)||[]),slot]);}return map;},[slots]);
 const picked=slots.find(slot=>slot.id===value);
 const firstDay=picked?dayKey(picked.start):[...byDay.keys()][0];
 const [{year,month},setMonth]=useState(()=>{const [y,m]=(firstDay||dayKey(Date.now())).split('-').map(Number);return {year:y,month:m-1};});
 const [day,setDay]=useState(firstDay||'');
 const today=dayKey(Date.now());
 const first=new Date(Date.UTC(year,month,1)),lead=(first.getUTCDay()+6)%7,count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 const title=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
 const names=[...Array(7)].map((_,i)=>new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,1+i)))); // Monday first
 const move=step=>setMonth(({year:y,month:m})=>{const next=new Date(Date.UTC(y,m+step,1));return {year:next.getUTCFullYear(),month:next.getUTCMonth()};});
 const times=day?byDay.get(day)||[]:[];
 const timeLabel=slot=>new Intl.DateTimeFormat(locale,{hour:'numeric',minute:'2-digit',timeZone:zone}).format(new Date(slot.start));
 const dayLabel=day?new Intl.DateTimeFormat(locale,{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(`${day}T12:00:00Z`)):'';
 if(!slots.length)return null;
 return <div className={`slot-calendar${compact?' is-compact':''}`} dir={ar?'rtl':'ltr'}>
  <div className="slot-calendar-dates"><div className="slot-calendar-head"><button type="button" aria-label={L('Previous month','الشهر السابق')} onClick={()=>move(-1)}><ChevronLeft size={16} aria-hidden="true"/></button><strong>{title}</strong><button type="button" aria-label={L('Next month','الشهر التالي')} onClick={()=>move(1)}><ChevronRight size={16} aria-hidden="true"/></button></div>
  <div className="slot-calendar-grid" role="grid" aria-label={title}>
   {names.map(name=><span key={name} className="slot-calendar-dow" role="columnheader">{name}</span>)}
   {[...Array(lead)].map((_,i)=><span key={`b${i}`} aria-hidden="true"/>)}
   {[...Array(count)].map((_,i)=>{const key=`${year}-${pad(month+1)}-${pad(i+1)}`,has=byDay.has(key);return <button key={key} type="button" role="gridcell" className={`slot-calendar-day${has?' has-times':''}${key===day?' is-selected':''}${key===today?' is-today':''}`} disabled={!has} aria-pressed={key===day} aria-label={has?`${key}, ${byDay.get(key).length} ${L('times','مواعيد')}`:key} onClick={()=>{setDay(key);if(compact&&(!picked||dayKey(picked.start)!==key))onChange('');}}>{i+1}</button>;})}
  </div>
  </div>
  <div className="slot-calendar-times" aria-live="polite">
   {compact&&<small className="slot-calendar-zone">{L('Toronto time','بتوقيت تورونتو')}</small>}
   {day?<><p className="slot-calendar-day-title">{dayLabel}</p>{compact?<select aria-label={L('Available meeting time','وقت الاجتماع المتاح')} value={times.some(slot=>slot.id===value)?value:''} onChange={event=>onChange(event.target.value)} disabled={!times.length}><option value="" disabled>{L('Choose a time','اختر وقتاً')}</option>{times.map(slot=><option key={slot.id} value={slot.id}>{timeLabel(slot)} · {slot.durationMin} {L('min','دقيقة')}</option>)}</select>:<div className="slot-calendar-list">{times.map(slot=><button key={slot.id} type="button" className={`slot-calendar-time${slot.id===value?' is-selected':''}`} aria-pressed={slot.id===value} onClick={()=>onChange(slot.id)}><b>{timeLabel(slot)}</b><small>{slot.durationMin} {L('min','دقيقة')}</small></button>)}</div>}</>:<p className="slot-calendar-hint">{L('Choose a day to see its times.','اختر يوماً لعرض مواعيده.')}</p>}
  </div>
 </div>;
}
