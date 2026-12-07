import {Fragment,useEffect,useId,useRef,useState} from 'react';
import AtomEditor from './AtomEditor';
import EquipmentRentalPicker from './EquipmentRentalPicker';
import {BOOKING_GOALS} from '../lib/bookingGoals';
import {bookingTreeViewerName} from '../lib/bookingAtoms.mjs';
import {useTree} from '../lib/tree';
import {numberedRentalCatalog} from '../lib/numberedRentalCatalog';
import {AtomGroups} from '../echo/bookingReview';
import {sectionLines,submittedSectionLines} from '../lib/bookingReviewModel';
import './bookingDraftReview.css';
import './clientBookingSections.css';

// The client dashboard's Booking draft shows exactly what the Booking review in Echo Smart Cart shows:
// the same sections, the same data atoms, grouped Entered / Needs attention / Optional, with each service's equipment in a table.
// edit={{onSave(path,value,acknowledgeReset)}} turns every atom's pencil into an in-place editor (edit, add, delete, reorder).
export default function BookingDraftReview({order,snapshot=false,ar=false,edit=null,stepped=false}){
 const [editing,setEditing]=useState(null);
 const [rentalBusy,setRentalBusy]=useState(false),rentalLock=useRef(false);
 const rentalEdit=edit?{...edit,onSave:async(...args)=>{if(rentalLock.current)throw new Error(ar?'جارٍ حفظ المعدات':'Equipment is being saved.');rentalLock.current=true;setRentalBusy(true);try{return await edit.onSave(...args);}finally{rentalLock.current=false;setRentalBusy(false);}}}:null;
 const [activeStep,setActiveStep]=useState(0),[subTab,setSubTab]=useState('dj');
 const stepId=useId(),tabRail=useRef(null);
 useEffect(()=>{
  const rail=tabRail.current;if(!rail)return;
  const wheel=event=>{
   if(event.ctrlKey||rail.scrollWidth<=rail.clientWidth||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
   const before=rail.scrollLeft,delta=event.deltaY*(event.deltaMode===1?20:event.deltaMode===2?rail.clientWidth:1);
   rail.scrollLeft+=ar?-delta:delta;
   if(rail.scrollLeft!==before)event.preventDefault();
  };
  rail.addEventListener('wheel',wheel,{passive:false});return()=>rail.removeEventListener('wheel',wheel);
 },[stepped,ar]);
 order={...order,event:{...order?.event,venue:{...order?.event?.venue,country:'Canada'}}};
 const tr=(en,arabic)=>ar?arabic:en,{catalog,equipment,loading}=useTree(),rentals=numberedRentalCatalog(catalog,equipment);
 // Dashboard wording comes from the Booking Tree: the step titles and the two service atom names.
 const goalTitle=goal=>ar?goal.ar:goal.title;
 const sections=BOOKING_GOALS.map(goal=>{const result=snapshot?submittedSectionLines(order,goal,ar,rentals,loading):sectionLines(order,goal,ar,rentals,loading);const title=order?.event?.type==='other'?order.event.title:'';return {...result,lines:result.lines.filter(line=>line.key!=='event.title'&&!(stepped&&['references.photos','references.files'].includes(line.key))).map(line=>bookingTreeViewerName(line.key,ar)?{...line,label:bookingTreeViewerName(line.key,ar)}:line).map(line=>line.key==='event.type'&&title?{...line,value:title}:line.key==='event.venue.country'?{...line,value:'Canada',empty:false}:line)};});
 const moveStep=event=>{
  const buttons=Array.from(event.currentTarget.querySelectorAll('[role="tab"]'));
  const index=buttons.indexOf(event.target);if(index<0)return;
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:event.key==='ArrowRight'?(index+(ar?-1:1)+buttons.length)%buttons.length:event.key==='ArrowLeft'?(index+(ar?1:-1)+buttons.length)%buttons.length:null;
  if(next===null)return;event.preventDefault();setActiveStep(next);buttons[next].focus();
 };
 return (
  <div className={stepped?'bdr bdr-stepped':'bdr'} dir={ar?"rtl":"ltr"}>
   {stepped&&<div ref={tabRail} className="bdr-steps" role="tablist" aria-label={tr('Booking detail steps','خطوات تفاصيل الحجز')} onKeyDown={moveStep}>{BOOKING_GOALS.map((goal,index)=><button key={goal.id} type="button" role="tab" id={`${stepId}-${goal.id}-tab`} aria-controls={`${stepId}-${goal.id}-panel`} aria-selected={activeStep===index} tabIndex={activeStep===index?0:-1} onClick={()=>setActiveStep(index)}><span className="bdr-step-number" aria-hidden="true">{String(index+1).padStart(2,'0')}</span><span>{goalTitle(goal)}</span></button>)}</div>}
   {BOOKING_GOALS.map((goal,index)=>{
   const {progress,lines}=sections[index];
   const serviceOf=line=>line.key.startsWith('music.serviceChoices.')?'offering:'+line.key.split('.')[2]:/^music\.mc/.test(line.key)?'mc':/^music\./.test(line.key)?'dj':'rental';
   const customIds=[...new Set(lines.filter(line=>line.key.startsWith('music.serviceChoices.')).map(line=>line.key.split('.')[2]))];
   const customTabs=customIds.map(id=>{const row=catalog.find(row=>row.id===id),saved=order.music?.serviceChoices?.[id];return ['offering:'+id,(ar&&row?.nameAr)||row?.name||(ar&&saved?.nameAr)||saved?.name||lines.find(line=>line.key===`music.serviceChoices.${id}.requested`)?.label||id];});
   const tabs=goal.id==='music'?[['dj',tr('DJ service','خدمة الدي جي')],['mc',tr('MC hosting','تقديم الحفل')],['rental',tr('Equipment rental','تأجير المعدات')],...customTabs].filter(([id])=>lines.some(line=>serviceOf(line)===id)):[],current=tabs.some(([id])=>id===subTab)?subTab:tabs[0]?.[0],shown=tabs.length?lines.filter(line=>serviceOf(line)===current):lines;

   return <Fragment key={goal.id}>
   {tabs.length>1&&(!stepped||activeStep===index)&&<div className="bdr-subtabs" role="tablist" aria-label={tr('Services','الخدمات')}>{tabs.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={current===id} onClick={()=>setSubTab(id)}>{label}</button>)}</div>}
   <section className="bdr-section" data-goal={goal.id} aria-label={stepped?undefined:goalTitle(goal)} role={stepped?'tabpanel':undefined} id={stepped?`${stepId}-${goal.id}-panel`:undefined} aria-labelledby={stepped?`${stepId}-${goal.id}-tab`:undefined} tabIndex={stepped?0:undefined} hidden={stepped&&activeStep!==index}>
    {stepped&&goal.id==='contact'&&<p className="bdr-note" role="note">{typeof window!=='undefined'&&window.location.pathname.startsWith('/dashboard')?<>{ar?'يمكن تعديل المعلومات الشخصية من تبويب ':'Personal info can only be edited from the '}<a className="bdr-note-link" href="/dashboard/profile">{ar?'«المعلومات الشخصية»':'Personal info tab'}</a>{ar?' فقط.':'.'}</>:tr('Personal info can only be edited from the Personal info tab.','يمكن تعديل المعلومات الشخصية من تبويب «المعلومات الشخصية» فقط.')}</p>}
    {stepped&&goal.id==='additional'&&<p className="bdr-note" role="note">{tr('Inspiration photos and Event documents are viewed and edited in the Shared files tab.','تُعرض صور الإلهام ومستندات المناسبة وتُعدَّل في تبويب الملفات المشتركة.')}</p>}
    <div className="bdr-atoms"><AtomGroups lines={shown} progress={progress} tr={tr} table renderLine={line=>stepped&&line.category&&line.items?.length?<EquipmentRentalPicker line={line} equipment={equipment} order={order} edit={rentalEdit} saving={rentalBusy||edit?.disabled} ar={ar}/>:null} review={edit&&goal.id!=='contact'?{onEdit:setEditing,disabled:edit.disabled}:undefined}/></div>
   </section></Fragment>;})}
   {editing&&<AtomEditor key={editing.key} line={editing} equipment={equipment} order={order} ar={ar} token={edit.token} staged={edit.staged} onSave={edit.onSave} onClose={()=>setEditing(null)}/>}</div>
 );
}
