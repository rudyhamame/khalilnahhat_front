import {useTree} from '../lib/tree';
import {customServiceOfferings} from '../lib/serviceOfferings';
import {serviceIcon} from '../lib/serviceIcons';
import {bookingAtomInputProps,requiredMark} from '../lib/bookingAtoms.mjs';
import {useBookingRules} from '../lib/bookingRules';
import {useEventOrder} from './eventOrderContext';
import {FieldCode} from './BookingPhases';
import './additionalEchoServices.css';
export default function AdditionalEchoServices({ar=false}){
 useBookingRules();
 const {catalog,loading}=useTree(),ctx=useEventOrder(),selected=ctx?.order?.music?.additionalServices||[],services=customServiceOfferings(catalog),locked=!ctx?.draftEditable;
 if(loading||(!services.length&&!selected.length))return null;
 const unavailable=selected.filter(id=>!services.some(row=>row.id===id));
 const toggle=(id,checked)=>ctx.setField('music.additionalServices',checked?[...new Set([...selected,id])]:selected.filter(value=>value!==id));
 return <section className="additional-echo-services booking-services" dir={ar?'rtl':'ltr'} aria-labelledby="additional-echo-services-title">
  <header><span className="avail-kicker"><FieldCode k="music.additionalServices"/>{ar?'خدمات إيكو إضافية':'MORE ECHO SERVICES'}{requiredMark('music.additionalServices')}</span><h2 id="additional-echo-services-title">{ar?'أضف لمستك إلى الفعالية':'Make the event your own'}</h2><p>{ar?'اختر الخدمات التي تهمك. سنناقش التفاصيل بعد تأكيد التوفر.':'Choose the services you’re interested in. We’ll discuss the details after confirming availability.'}</p></header>
  <div className="additional-echo-services-grid" {...bookingAtomInputProps('music.additionalServices',ctx?.order)} role="group" aria-label={ar?'خدمات إيكو إضافية':'Other Echo services'}>
   {services.map(service=>{const Icon=serviceIcon(service),checked=selected.includes(service.id),name=(ar&&service.nameAr)||service.name;return <label className={`additional-service-card${checked?' is-selected':''}`} key={service.id}>
    {service.imageUrl?<img src={service.imageUrl} alt="" loading="lazy"/>:<span className="additional-service-icon"><Icon size={26}/></span>}
    <span className="additional-service-copy"><strong>{name}</strong>{(service.description||service.descriptionAr)&&<span>{(ar&&service.descriptionAr)||service.description}</span>}</span>
    <input type="checkbox" checked={checked} disabled={locked||(!checked&&selected.length>=40)} aria-label={name} onChange={e=>toggle(service.id,e.target.checked)}/>
   </label>;})}
   {unavailable.map(id=><div className="additional-service-unavailable" key={id}><span>{id} · {ar?'لم تعد هذه الخدمة متاحة':'This service is no longer published'}</span><button type="button" disabled={locked} onClick={()=>toggle(id,false)}>{ar?'إزالة':'Remove'}</button></div>)}
  </div>
 </section>;
}
