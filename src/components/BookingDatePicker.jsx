import {useState} from 'react';
import {ChevronLeft,ChevronRight,RefreshCw} from 'lucide-react';
import BookingCalendarMonth from '../echo/BookingCalendarMonth';
import useBookingAvailability from '../echo/useBookingAvailability';
import {bookingDayState,dateKey,torontoToday} from '../lib/bookingCalendar';
import '../echo/homeAvailability.css';
import './bookingDatePicker.css';
const parse=key=>new Date(`${key}T12:00:00`);
export default function BookingDatePicker({value,onChange,ar=false,disabled=false}){
 const today=torontoToday(),[focus,setFocus]=useState(value||today),[refresh,setRefresh]=useState(0);
 const current=parse(focus),year=current.getFullYear(),month=current.getMonth(),locale=ar?'ar-CA':'en-CA',tr=(en,arabic)=>ar?arabic:en;
 const minYear=Math.min(parse(today).getFullYear()-5,year),maxYear=Math.max(parse(today).getFullYear()+15,year),state=useBookingAvailability(year,refresh);
 const ready=state.status==='ready'&&state.data?.year===year;
 const stateOf=key=>bookingDayState(key,state,year,today);
 const statusLabel=key=>({unknown:tr('Unavailable','غير متاح'),past:tr('Past date','تاريخ سابق'),booked:tr('Booked all day','محجوز طوال اليوم'),free:tr('Available','متاح')}[stateOf(key)]);
 const move=direction=>{const next=new Date(year,month+direction,1,12);if(next.getFullYear()>=minYear&&next.getFullYear()<=maxYear)setFocus(dateKey(next));};
 return <div className="booking-date-picker" dir={ar?'rtl':'ltr'}>
  <div className="booking-date-navigation"><button type="button" aria-label={tr('Previous month','الشهر السابق')} disabled={disabled} onClick={()=>move(-1)}><ChevronLeft size={17}/></button><strong aria-live="polite">{current.toLocaleDateString(locale,{month:'long',year:'numeric'})}</strong><button type="button" aria-label={tr('Next month','الشهر التالي')} disabled={disabled} onClick={()=>move(1)}><ChevronRight size={17}/></button></div>
  <div className="booking-date-tools"><button type="button" disabled={disabled} onClick={()=>setFocus(today)}>{tr('Today','اليوم')}</button><select aria-label={tr('Choose year','اختر السنة')} disabled={disabled} value={year} onChange={event=>setFocus(dateKey(new Date(Number(event.target.value),month,1,12)))}>{Array.from({length:maxYear-minYear+1},(_,i)=><option key={minYear+i} value={minYear+i}>{minYear+i}</option>)}</select><button type="button" disabled={disabled} aria-label={tr('Refresh availability','تحديث المواعيد')} onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={15}/></button></div>
  {!ready?<p role="status">{state.status==='error'?tr('Could not load availability.','تعذر تحميل المواعيد.'):tr('Loading the calendar…','جارٍ تحميل التقويم…')}{state.status==='error'&&<button type="button" onClick={()=>setRefresh(n=>n+1)}>{tr('Retry','إعادة المحاولة')}</button>}</p>:<BookingCalendarMonth year={year} month={month} selected={value} today={today} confirmedDate={value} stateOf={stateOf} statusLabel={statusLabel} onSelect={onChange} ar={ar} disabled={disabled}/>}
 </div>;
}
