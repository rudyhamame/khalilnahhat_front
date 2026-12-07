import {Fragment} from 'react';
import {ArrowDown} from 'lucide-react';
import {useTree} from '../lib/tree';
import {customServiceOfferings,serviceOfferingAtom,serviceOfferingSections} from '../lib/serviceOfferings';
import {serviceIcon} from '../lib/serviceIcons';
import {bookingAtomInputProps,requiredMark} from '../lib/bookingAtoms.mjs';
import {useBookingRules} from '../lib/bookingRules';
import {useEventOrder} from './eventOrderContext';
import {FieldCode,ServiceLine} from './BookingPhases';
import BookingStep from './BookingStep';
import './rentalsHero.css';
import './bookingJourney.css';
import './bookingMobile.css';
import './additionalEchoServices.css';

export function EchoServiceChoice({service,index=0,choice={},code,locked=false,ar=false,onChange}){
 const checked=choice.requested===true,declined=choice.requested===false,Icon=serviceIcon(service),path=serviceOfferingAtom(service.id),detailsPath=`music.serviceChoices.${service.id}.details`;
 const name=(ar&&service.nameAr)||service.name,description=(ar&&service.descriptionAr)||service.description||'',tr=(en,arabic)=>ar?arabic:en;
 const choose=value=>onChange(path,value);
 return <div className="booking-services offered-service-booking" dir={ar?'rtl':'ltr'} data-service-id={service.id} id={'service-'+service.id}>
  {service.imageUrl&&<img className="dj-service-hero offered-service-hero" src={service.imageUrl} alt={name} loading="lazy"/>}
  <BookingStep number={8+index} side={index%2?'right':'left'} className="dj-service-step offered-service-step"
   title={tr(`Would you like ${name} at your event?`,`هل تريد ${name} في فعاليتك؟`)} cardTitle={tr(`Add ${name}`,`إضافة ${name}`)} copy={description}>
   <aside className="event-type-column dj-choice">
    <span className="avail-kicker"><FieldCode k={path} code={code&&code+'.01'}/>{name.toLocaleUpperCase()}{requiredMark(path)}</span>
    <div {...bookingAtomInputProps(path)} role="group" aria-label={name}>
     <button type="button" data-event-choice aria-pressed={checked} disabled={locked} onClick={()=>choose(true)}><Icon size={17} strokeWidth={1.6} aria-hidden="true"/><span>{tr(`Yes, add ${name}`,`نعم، أضف ${name}`)}</span></button>
     <button type="button" data-event-choice aria-pressed={!checked&&declined} disabled={locked} onClick={()=>choose(false)}><ArrowDown size={17} strokeWidth={1.6} aria-hidden="true"/><span>{tr('No, skip this service','لا، تجاوز هذه الخدمة')}</span></button>
    </div>
   </aside>
   {checked&&service.hasBookingDetails&&<label className="offered-service-details"><span><FieldCode k={detailsPath} code={code&&code+'.02'}/>{tr('Details (optional)','تفاصيل (اختياري)')}</span><textarea {...bookingAtomInputProps(detailsPath)} rows={4} disabled={locked} value={choice.details||''} onChange={event=>onChange(detailsPath,event.target.value||null)}/></label>}
  </BookingStep>
 </div>;
}
export default function AdditionalEchoServices({ar=false}){
 useBookingRules();
 const {catalog,loading}=useTree(),ctx=useEventOrder(),choices=ctx?.order?.music?.serviceChoices||{},sections=serviceOfferingSections(catalog),services=customServiceOfferings(catalog),locked=!ctx?.draftEditable;
 if(loading||(!services.length&&!Object.keys(choices).length))return null;
 const unavailable=Object.keys(choices).filter(id=>choices[id]?.requested===true&&!services.some(row=>row.id===id));
 const change=(path,value)=>ctx.setField(path,value);
 return <>{sections.map(({service,code},index)=><Fragment key={service.id}>
  <ServiceLine id={service.id} kind="start" ar={ar}/>
  <EchoServiceChoice service={service} index={index} choice={choices[service.id]} code={code} locked={locked} ar={ar} onChange={change}/>
  <ServiceLine id={service.id} ar={ar}/>
 </Fragment>)}
 {unavailable.length>0&&<section className="unavailable-echo-services" dir={ar?'rtl':'ltr'} aria-label={ar?'خدمات تحتاج مراجعة':'Services to review'}>{unavailable.map(id=><div className="additional-service-unavailable" key={id}><span>{choices[id].name||id} · {ar?'لم تعد هذه الخدمة متاحة':'This service is no longer published'}</span><button type="button" disabled={locked} onClick={()=>change(serviceOfferingAtom(id),false)}>{ar?'إزالة':'Remove'}</button></div>)}</section>}
 </>;
}
