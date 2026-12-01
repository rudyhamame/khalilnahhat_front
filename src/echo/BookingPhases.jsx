import {bookingStepDefinition,hasBookingServices} from '../lib/bookingFlow.mjs';
import {useEffect,useState} from 'react';
import {useTreeSteps,useTreeService} from '../lib/tree';
import {requiredMark} from '../lib/bookingAtoms.mjs';
import {fieldCode} from '../lib/eventPageModel';
import './bookingPhases.css';

// The four steps of the Booking page (Echo Services holds the DJ, MC and rental equipment). Music Preferences is not a step of its own: it is a sub-step (03.01) of DJ Khalil Service, shown only while that service is chosen.
// The step names and texts come from the shared step definitions (lib/bookingFlow.mjs), so the Booking page, the Booking review and the Booking draft can never differ.
const COMPACT_LABELS={personal:['Personal','شخصي'],event:['Event','الفعالية'],dj:['Services','الخدمات'],additional:['Extras','إضافي']};
const PHASE_STEPS=[['personal','customer'],['event','event'],['dj','music'],['additional','additional']];
const ALL_PHASES=PHASE_STEPS.map(([phase,step])=>{const definition=bookingStepDefinition(step);return [phase,definition.title,definition.ar,definition.description,definition.descriptionAr];});
// Steps exist only while their service is in the catalogue.
const usePhases=()=>{const steps=useTreeSteps();return ALL_PHASES.filter(row=>row[0]!=='dj'||hasBookingServices(steps));}; // step 3 is always "Echo Services" (the step definition), whatever the DJ service is called
// Longer headings for the page; the step bar keeps the short names above.
const HEADINGS={personal:['Personal info: who we are planning with','المعلومات الشخصية: مع من نخطط'],event:['Event info: your occasion, date, guests and venue','معلومات الفعالية: المناسبة والموعد والضيوف والمكان'],dj:['Echo Services','خدمات إيكو'],rental:['Rental equipments','معدات التأجير'],additional:['Additional info: inspiration, documents and notes','معلومات إضافية: أفكار ومستندات وملاحظات']};

export function PhaseHeading({id,ar=false}){
 const phases=usePhases(),index=phases.findIndex(([key])=>key===id);
 if(index<0)return null;
 const [,en,arabic,subEn,subAr]=phases[index],n=index+1;
 return <div className="booking-phase" id={`booking-phase-${n}`} data-phase={id} dir={ar?'rtl':'ltr'}><span>{ar?`الخطوة ${n} من ${phases.length}`:`STEP ${n} OF ${phases.length}`}</span><h2>{id==='dj'?(ar?'خدمات إيكو':'Echo Services'):HEADINGS[id]?.[ar?1:0]||(ar?arabic:en)}</h2>{subEn&&<p className="booking-phase-sub">{ar?subAr:subEn}</p>}</div>;
}

export function PhaseBar({ar=false}){
 const phases=usePhases(),count=phases.length;
 const [state,setState]=useState({active:1,show:false});
 // Like the footer: only while scrolling down.
 const [down,setDown]=useState(true);
 useEffect(()=>{let last=window.scrollY;const positions=new WeakMap();const onScroll=event=>{const target=event.target,documentScroll=target===document||target===window,y=documentScroll?window.scrollY:target.scrollTop||0,previous=documentScroll?last:positions.get(target)??y,delta=y-previous;if(documentScroll)last=y;else positions.set(target,y);if(Math.abs(delta)>=2)setDown(delta>0);};window.addEventListener('scroll',onScroll,{passive:true,capture:true});return()=>window.removeEventListener('scroll',onScroll,true);},[]);
 useEffect(()=>{
  let frame=0;
  const update=()=>{
   frame=0;
   const tops=Array.from({length:count},(_,i)=>document.getElementById(`booking-phase-${i+1}`)?.getBoundingClientRect().top);
   if(tops[0]===undefined)return;
   let active=1;tops.forEach((top,index)=>{if(top!==undefined&&top<=window.innerHeight*.45)active=index+1;});
   const top=Math.max(8,(document.querySelector('.echo-header')?.getBoundingClientRect().bottom||0)+8);
   setState(current=>current.active===active&&current.show===(tops[0]<window.innerHeight*.6)&&current.top===top?current:{active,show:tops[0]<window.innerHeight*.6,top});
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  update();window.addEventListener('scroll',schedule,{passive:true,capture:true});window.addEventListener('resize',schedule);const timer=setInterval(schedule,1000);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule);clearInterval(timer);};
 },[count]);
 // The page's own textured backdrop keeps its texture and changes colour with the step in view.
 useEffect(()=>{const root=document.querySelector('.echo');root?.setAttribute('data-booking-phase',String(phases[state.active-1]?.[0]||'personal'));return()=>root?.removeAttribute('data-booking-phase');},[state.active,count]);// eslint-disable-line react-hooks/exhaustive-deps
 const go=n=>document.getElementById(`booking-phase-${n}`)?.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 return <nav className={`phase-bar${state.show&&down?' is-shown':''}`} style={{'--booking-steps-top':`${state.top||8}px`}} aria-label={ar?'خطوات الحجز':'Booking steps'} dir={ar?'rtl':'ltr'}>
  {phases.map(([key,en,arabic],index)=><button key={key} type="button" className={state.active===index+1?'is-active':''} aria-current={state.active===index+1?'step':undefined} aria-label={`${index+1} ${ar?arabic:en}`} onClick={()=>go(index+1)}><b>{index+1}</b><span className="phase-label-full">{ar?arabic:en}</span><span className="phase-label-short" aria-hidden="true">{COMPACT_LABELS[key][ar?1:0]}</span></button>)}
 </nav>;
}

// The STEP.SEC.ATOM number in front of a form label (pass a field `k`, or a ready-made `code` for a whole section).
// star: put the required mark (from the Tree's live rule) right after a name that sits before the badge.
export function FieldCode({k,code,star=false}){return <>{star&&requiredMark(k)}<i className="ysf-order" aria-hidden="true" data-booking-atom={k}>{code||fieldCode(k)}</i></>;}

// A thin line with a small hint, opening or closing one service of the Echo Services step ("Start of DJ Khalil Nahhat" / "End of ..."). The name comes from the tree; rentals are one group.
export function ServiceLine({id,kind='end',ar=false}){
 const svc=useTreeService(id,ar),name=id==='rental'?(ar?'معدات التأجير':'Rental equipment'):svc.name;
 if(id!=='rental'&&!svc.exists)return null;
 const start=kind==='start';
 return <div className="service-end" data-kind={kind} role="separator"><span>{ar?`${start?'بداية':'نهاية'} خدمة ${name}`:`${start?'Start':'End'} of ${name} service`}</span></div>;
}
