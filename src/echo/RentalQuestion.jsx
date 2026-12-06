import {bookingAtomInputProps,requiredMark} from '../lib/bookingAtoms.mjs';
import {ArrowDown,Boxes} from 'lucide-react';
import {useTree,useTreeService} from '../lib/tree';
import BookingStep from './BookingStep';
import {FieldCode} from './BookingPhases';
import {useEventOrder} from './eventOrderContext';
import {rentalServices,isMc} from '../lib/numberedRentalCatalog';

// First section of the Rental step: asks whether the client needs equipment to rent (rental.requested), like the DJ question.
// Yes opens the rental explorer below; No hides it and clears any equipment / rental services already chosen.
export const rentalAnswer=order=>order?.rental?.requested??null;
// Yes opens only the Rental Equipment sub-section in place: wait for it to mount, then bring it into view (no page reload).
function showRentalSubstep(){let tries=0;const timer=setInterval(()=>{const target=document.getElementById('rental-substep');if(target){clearInterval(timer);target.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}else if(++tries>40)clearInterval(timer);},50);}
export default function RentalQuestion({ar=false}){
  const tr=(en,arabic)=>ar?arabic:en,ctx=useEventOrder(),{catalog}=useTree(),dj=useTreeService('dj',ar),svc=useTreeService('rental',ar),names=rentalServices(catalog).filter(row=>!isMc(row)).map(row=>(ar&&row.nameAr)||row.name).join(ar?'، ':', '),order=ctx?.order,answer=rentalAnswer(order),hasItems=Boolean(order?.equipment?.length>0),locked=!ctx?.draftEditable;
  return <div className="booking-services rental-question-wrap" dir={ar?'rtl':'ltr'}>
    <img className="dj-service-hero rental-service-hero" src={svc.imageUrl||"/echo/rental-service-hero.webp"} width="1254" height="1254" alt={tr('Rental Equipment Service: speakers, a subwoofer, moving-head lights, light tubes and an LED wall on flight cases','خدمة تأجير المعدات: سماعات وساب ووفر وإضاءة متحركة وأنابيب إضاءة وشاشة LED على صناديق الشحن')} loading="lazy"/>
    <BookingStep number={7} side="right" className="dj-service-step rental-question-step" title={svc.name?tr(`Would you like ${svc.name} for your event?`,`هل تريد ${svc.name} لفعاليتك؟`):tr('Do you need equipment to rent?','هل تحتاج إلى معدات للتأجير؟')} cardTitle={<>{svc.name||tr('Rental equipment','معدات التأجير')}</>}
      copy={svc.description||tr(`${dj.name?`Besides ${dj.name}, we`:'We'} rent equipment: ${names}. Tell us if your event needs any equipment; if it does, the equipment list opens below.`,`${dj.name?`إلى جانب ${dj.name}، نؤجر`:'نؤجر'} معدات: ${names}. أخبرنا إن كانت فعاليتك تحتاج إلى معدات، وإن كانت كذلك تُفتح قائمة المعدات أدناه.`)}>
      <aside className="event-type-column dj-choice">
        <span className="avail-kicker"><FieldCode k="rental.requested"/>{(svc.name?svc.name.toUpperCase():tr('RENTAL EQUIPMENT','معدات التأجير'))+requiredMark('rental.requested')}</span>
        <div {...bookingAtomInputProps('rental.requested',order)} role="group" aria-label={tr('Do you need equipment to rent?','هل تحتاج إلى معدات للتأجير؟')}>
          <button type="button" data-event-choice disabled={locked} aria-pressed={answer===true} onClick={()=>{ctx.setField('rental.requested',true);showRentalSubstep();}}><Boxes size={17} strokeWidth={1.6} aria-hidden="true"/><span>{tr('Yes, show the equipment','نعم، اعرض المعدات')}</span></button>
          <button type="button" data-event-choice disabled={locked} aria-pressed={answer===false} onClick={()=>{if(hasItems&&!window.confirm(tr('Remove your selected equipment and rental services?','هل تريد إزالة المعدات وخدمات التأجير المحددة؟')))return;ctx.editDraft([{path:'rental.requested',value:false},...(hasItems?[{path:'equipment',value:[]},{path:'services',value:(order.services||[]).filter(id=>['dj','mc'].includes(id))}]:[])]);}}><ArrowDown size={17} strokeWidth={1.6} aria-hidden="true"/><span>{tr('No, I do not need equipment','لا، لا أحتاج إلى معدات')}</span></button>
        </div>
      </aside>
    </BookingStep>
  </div>;
}
