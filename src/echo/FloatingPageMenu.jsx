import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CalendarDays} from 'lucide-react';
import {PUBLIC_PAGE_PATHS} from '../lib/publicPages';
import AccountMenu from './AccountMenu';
import './floatingPageMenu.css';

export default function FloatingPageMenu({headerRef,...props}){
 const showBook=props.path!==PUBLIC_PAGE_PATHS.availability;
 const [visible,setVisible]=useState(false),anchor=useRef(null),spacer=useRef(null);
 useEffect(()=>{
  const header=headerRef.current;
  if(!header)return undefined;
  const update=()=>{
   const rect=header.getBoundingClientRect();
   // Only replace a header that has actually scrolled above the viewport.
   // Fullscreen views and headers hidden by CSS do not need another menu.
   setVisible(rect.height>0&&rect.width>0&&rect.bottom<=0);
  };
  const observer=new IntersectionObserver(update,{threshold:0});
  observer.observe(header);update();
  return()=>observer.disconnect();
 },[headerRef]);

 useEffect(()=>{
  if(!visible)return undefined;
  const node=anchor.current;
  let frame=0,observed=[];
  const transitioning=new Set();
  const resize=new ResizeObserver(()=>schedule());
  const measure=()=>{
   frame=0;
   for(const item of transitioning)if(!item.isConnected)transitioning.delete(item);
   const zoom=parseFloat(getComputedStyle(document.documentElement).zoom)||1;
   const obstacles=[...document.querySelectorAll('.booking-footer,.booking-footer-tab,.echo-archive-player')];
   if(obstacles.length!==observed.length||obstacles.some((item,index)=>item!==observed[index])){
    resize.disconnect();obstacles.forEach(item=>resize.observe(item));observed=obstacles;
   }
   const left=node.getBoundingClientRect().left;
   let clearance=0;
   for(const item of obstacles){
    const rect=item.getBoundingClientRect();
    if(rect.width&&rect.height&&rect.left<left+56*zoom&&rect.right>left&&rect.top<innerHeight&&rect.bottom>0){
     clearance=Math.max(clearance,(innerHeight-rect.top)/zoom);
    }
   }
   node.style.setProperty('--echo-floating-clearance',`${clearance}px`);
   spacer.current?.style.setProperty('--echo-floating-clearance',`${clearance}px`);
   if(transitioning.size)schedule();
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const mutations=new MutationObserver(schedule);
  mutations.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
  const transition=event=>{
   if(!event.target.matches?.('.booking-footer,.booking-footer-tab,.echo-archive-player'))return;
   if(event.type==='transitionrun')transitioning.add(event.target);
   else transitioning.delete(event.target);
   schedule();
  };
  document.addEventListener('transitionrun',transition,true);
  document.addEventListener('transitionend',transition,true);
  document.addEventListener('transitioncancel',transition,true);
  window.addEventListener('resize',schedule);measure();
  return()=>{
   cancelAnimationFrame(frame);resize.disconnect();mutations.disconnect();window.removeEventListener('resize',schedule);
   document.removeEventListener('transitionrun',transition,true);
   document.removeEventListener('transitionend',transition,true);
   document.removeEventListener('transitioncancel',transition,true);
  };
 },[visible]);

 return visible?<>
  <div className={`echo-floating-menu-spacer${showBook?' has-book':''}`} ref={spacer} aria-hidden="true"/>
  {createPortal(<div className={`echo-floating-menu-anchor${showBook?' has-book':''}`} ref={anchor}>
   {showBook&&<a className="echo-floating-book" href={PUBLIC_PAGE_PATHS.availability} aria-label={props.ar?'احجز فعالية':'Book an event'} dir={props.ar?'rtl':'ltr'}><CalendarDays size={19} aria-hidden="true"/><span>{props.ar?'احجز':'Book'}</span></a>}
   <AccountMenu {...props} floating/>
  </div>,document.body)}
 </>:null;
}
