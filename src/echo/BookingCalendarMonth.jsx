import {Check} from 'lucide-react';
import {calendarDays,dateKey} from '../lib/bookingCalendar';

// The Booking page and dashboard date editor render the same month grid.
export default function BookingCalendarMonth({year,month,selected,today,confirmedDate,stateOf,statusLabel,onSelect,ar=false,disabled=false}){
 const dates=calendarDays(year,month),locale=ar?'ar-CA':'en-CA';
 return <div className="avail-month" style={{'--calendar-weeks':dates.length/7}}>
  {Array.from({length:7},(_,i)=><span key={`weekday-${i}`} className="avail-weekday">{new Date(2026,10,i+1,12).toLocaleDateString(locale,{weekday:'short'})}</span>)}
  {dates.map(day=>{const key=dateKey(day),kind=stateOf(key),chosen=key===selected;return <button type="button" key={key} className={`avail-date is-${kind}${day.getMonth()!==month?' is-outside':''}${chosen?' is-selected':''}${key===today?' is-today':''}`} aria-label={`${day.toLocaleDateString(locale,{weekday:'long',month:'long',day:'numeric',year:'numeric'})} · ${statusLabel(key)}`} aria-pressed={chosen} disabled={disabled||kind==='booked'||kind==='unknown'||key<today} onClick={()=>onSelect(key)}><span>{day.getDate()}</span><small>{kind==='free'?(ar?'متاح':'Free'):kind==='booked'?(ar?'محجوز':'Booked'):''}</small>{chosen&&key===confirmedDate&&<Check size={12} aria-hidden="true"/>}</button>;})}
 </div>;
}
