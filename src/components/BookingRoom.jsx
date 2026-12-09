import {useEffect,useMemo,useRef,useState} from 'react';
import {useTree} from '../lib/tree';
import {apiRequest} from '../lib/api';
import {eventTypeLabel} from '../lib/eventTypeLabel';
import SetupSimulation from '../echo/SetupSimulation';
import {SimulationBoundary} from '../echo/ServiceVinyl';
import '../echo/room3d.css';
import './bookingRoom.css';

const emptyLayout={positions:{},plan:{room:{auto:true,width:14,depth:12},columns:null,tables:null},extras:{cake:false,sweetheart:false}};

export default function BookingRoom({request,token,admin=false,ar=false,onClose}){
 const {equipment}=useTree(),[loaded,setLoaded]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[message,setMessage]=useState(''),[seating,setSeating]=useState({guests:{},counts:{}}),[seatingDirty,setSeatingDirty]=useState(false);
 const draft=useRef(null),baseline=useRef(null),revision=useRef(0),seatingRevision=useRef(0),seatingRef=useRef({guests:{},counts:{}}),seatingBaseline=useRef('');
 const event=request.order?.event||{type:request.event?.eventType,guestCount:request.event?.guests};
 const title=event.title||event.name||eventTypeLabel(event.type,ar)||request.customerName;
 const cart=useMemo(()=>Object.fromEntries((request.order?.equipment||request.items?.filter(item=>!item.serviceId.startsWith('svc-')).map(item=>({...item,id:item.serviceId}))||[]).map(item=>[item.id,item])),[request]);
 const tr=(en,arabic)=>ar?arabic:en;
 useEffect(()=>{
  const controller=new AbortController();
  const path=`/service-requests/${encodeURIComponent(request.id)}`;
  Promise.all([apiRequest(`${path}/room`,{token,signal:controller.signal}),admin?Promise.resolve({plan:null}):apiRequest(`${path}/seating`,{token,signal:controller.signal})]).then(([{layout},{plan}])=>{
   if(controller.signal.aborted)return;
   revision.current=layout?.revision||0;seatingRevision.current=plan?.revision||0;
   let initial={guests:plan?.guests||{},counts:plan?.counts||{}};
   seatingBaseline.current=JSON.stringify(initial);
   if(!admin&&!plan){
    // Migrate this booking's existing browser chart only when the DB has no chart.
    // Keep the backup until the owner explicitly saves successfully.
    try{const old=JSON.parse(localStorage.getItem(`echo-seating-plan:booking-${request.id}`)||'null');if(old)initial={guests:old.guests||{},counts:old.counts||{}};}catch{/* No browser backup. */}
   }
   seatingRef.current=initial;setSeating(initial);setSeatingDirty(JSON.stringify(initial)!==seatingBaseline.current);setLoaded(layout||emptyLayout);
  }).catch(failure=>{if(!controller.signal.aborted)setError(failure.message);});
  return()=>controller.abort();
 },[request.id,token,admin]);
 const change=value=>{draft.current=value;const signature=JSON.stringify(value);if(baseline.current===null)baseline.current=signature;setDirty(signature!==baseline.current);setMessage('');};
 const changeSeating=value=>{seatingRef.current=value;setSeating(value);setSeatingDirty(JSON.stringify(value)!==seatingBaseline.current);setMessage('');};
 const save=async()=>{
  if(!draft.current||busy)return;const snapshot=structuredClone(draft.current),seatingSnapshot=structuredClone(seatingRef.current);setBusy(true);setError('');
  try{const result=await apiRequest(`/service-requests/${encodeURIComponent(request.id)}/room`,{method:admin?'PUT':'PATCH',token,body:admin?{...snapshot,revision:revision.current}:{revision:revision.current,columns:snapshot.plan.columns,tables:snapshot.plan.tables,furniturePositions:Object.fromEntries(Object.entries(snapshot.positions).filter(([key])=>/^room:(table|column):/.test(key)))}});revision.current=result.layout.revision;
   if(!admin){const saved=await apiRequest(`/service-requests/${encodeURIComponent(request.id)}/seating`,{method:'PUT',token,body:{...seatingSnapshot,revision:seatingRevision.current}});seatingRevision.current=saved.plan.revision;seatingBaseline.current=JSON.stringify(seatingSnapshot);setSeatingDirty(JSON.stringify(seatingRef.current)!==seatingBaseline.current);}
   baseline.current=JSON.stringify(snapshot);setDirty(JSON.stringify(draft.current)!==baseline.current);setMessage(admin?tr('Room layout saved. The client can see this arrangement.','تم حفظ مخطط الغرفة. يمكن للعميل رؤية هذا الترتيب.'):tr('Room settings, furniture positions and private seating chart saved.','تم حفظ إعدادات الغرفة ومواقع الطاولات والأعمدة ومخطط الجلوس الخاص.'));}catch(failure){setError(failure.message);}finally{setBusy(false);}
 };
 return <section className="booking-room" dir={ar?'rtl':'ltr'} aria-label={`${tr('Booking 3D room','غرفة الحجز ثلاثية الأبعاد')} · ${title}`}>
  <header className="booking-room-heading"><div className="booking-room-actions">{loaded&&<button type="button" className="primary-button" disabled={busy} onClick={save}>{busy?tr('Saving…','جارٍ الحفظ…'):admin?tr('Save room layout','حفظ مخطط الغرفة'):tr('Save room settings','حفظ إعدادات الغرفة')}</button>}{onClose&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>{if(!(dirty||seatingDirty)||window.confirm(tr('Close without saving your room changes?','إغلاق دون حفظ تعديلات الغرفة؟')))onClose();}}>{tr('Back to booking','العودة إلى الحجز')}</button>}</div></header>
  <div className="booking-room-feedback" aria-live="polite">{error?<p role="alert">{error} {!loaded&&<button type="button" onClick={()=>onClose?.()}>{tr('Back to booking','العودة إلى الحجز')}</button>}</p>:message?<p>{message}</p>:(dirty||seatingDirty)?<p>{tr('Unsaved changes.','تغييرات غير محفوظة.')}</p>:null}</div>
  {!loaded&&!error&&<p role="status">{tr('Loading the booking room…','جارٍ تحميل غرفة الحجز…')}</p>}
  {loaded&&<div className="echo echo-room-3d booking-room-surface" data-theme="dark"><SimulationBoundary ar={ar}><SetupSimulation items={equipment} cart={cart} services={request.order?.services||[]} event={event} active ar={ar} draftId={`booking-${request.id}`} canEditEquipment={admin} canEditFurniture roomLayout={loaded} onRoomLayoutChange={change} privateSeatingPlan={seating} onPrivateSeatingChange={changeSeating} canEditGuests={!admin}/></SimulationBoundary></div>}
 </section>;
}
