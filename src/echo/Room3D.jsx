import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {useTree} from '../lib/tree';
import {useCart} from './cart';
import {useEventOrder} from './eventOrderContext';
import {SimulationBoundary} from './ServiceVinyl';
import './setupSimulation.css';
import './room3d.css';

const SetupSimulation=lazy(()=>import('./SetupSimulation'));
// The dashboard room uses the same account booking draft as the Booking page.
export default function Room3D({lang}){
  const ar=lang.lang==='ar',tr=(en,arabic)=>ar?arabic:en;
  const draftCart=useCart(),order=useEventOrder(),{equipment:items}=useTree();
  const cart=order?.order?.equipment?Object.fromEntries(order.order.equipment.map(item=>[item.id,item])):draftCart;
  const section=useRef(null),[near,setNear]=useState(false),[visible,setVisible]=useState(false);
  useEffect(()=>{
    const node=section.current;if(!node||typeof IntersectionObserver==='undefined'){setNear(true);setVisible(true);return undefined;}
    const close=new IntersectionObserver(entries=>{if(entries[0].isIntersecting)setNear(true);},{rootMargin:'150% 0px'}),seen=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting),{threshold:.1});
    close.observe(node);seen.observe(node);
    return()=>{close.disconnect();seen.disconnect();};
  },[]);
  return <section id="room-3d" ref={section} className="echo-section echo-room-3d setup-showcase" aria-label={tr('3D Room','الغرفة ثلاثية الأبعاد')} dir={ar?'rtl':'ltr'}>

      <div className="room-3d-stage">{near&&<SimulationBoundary ar={ar}><Suspense fallback={<p className="simulation-loading" role="status">{tr('Building your room…','جارٍ إنشاء الغرفة…')}</p>}><SetupSimulation canEditEquipment={order?.user?.isAdmin===true} items={items} cart={cart} services={order?.order.services||[]} event={order?.order.event} active={visible} ar={ar} draftId={order?.draftId}/></Suspense></SimulationBoundary>}</div>
  </section>;
}
