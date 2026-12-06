import {isMixerAvailable} from '../lib/mixerAvailability';
import {useEffect,useId,useRef,useState} from 'react';
import {X,LogOut,UserRound,Home,TreePine,Radio,CalendarDays,Disc3,Box,Mail,Info,SlidersHorizontal} from 'lucide-react';
import {PUBLIC_PAGE_PATHS,publicPageSection} from '../lib/publicPages';
import {SEASONAL_TREE_ENABLED} from '../config/features';
import {publishArchiveMixerState} from '../lib/archivePlayerBridge';
import './accountMenu.css';

function WaveMenuIcon(){
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  <path d="M4 6c2.7-2 5.3 2 8 0s5.3-2 8 0"/>
  <path d="M4 12c2.7-2 5.3 2 8 0s5.3-2 8 0"/>
  <path d="M4 18c2.7-2 5.3 2 8 0s5.3-2 8 0"/>
 </svg>;
}

const destinations=[
 ['home',Home,'Home','الرئيسية'],['work',Disc3,'Music','الموسيقى'],['availability',CalendarDays,'Booking','الحجز'],
 ['live',Radio,'Live','البث المباشر'],['about',Info,'About','نبذة عنا'],['contact',Mail,'Contact','تواصل معنا'],
 ...(SEASONAL_TREE_ENABLED?[['tree',TreePine,'Tree','الشجرة']]:[]),
];
// The header button is the Menu icon; the menu lists Dashboard (with the account's initials badge), the pages and Log out.
export default function AccountMenu({user=null,ar=false,badge,onLogout,path='/',floating=false}){
 const [open,setOpen]=useState(false),root=useRef(null),first=useRef(null);
 const menuId=useId();
 const section=publicPageSection(path)||'home',active=section==='setup'?'availability':section,dashboard=user?.isAdmin?'/admin/live-stream':'/dashboard',tr=(en,arabic)=>ar?arabic:en;
 useEffect(()=>{
  if(!open)return undefined;
  const outside=event=>{if(!root.current?.contains(event.target))setOpen(false);};
  const key=event=>{if(event.key==='Escape'){setOpen(false);root.current?.querySelector('button')?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
  first.current?.focus();
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
 },[open]);
 return <div className={`echo-account-menu${floating?' echo-floating-menu':''}`} ref={root} dir={ar?'rtl':'ltr'}>
  <button type="button" className="echo-icon-button" aria-haspopup="menu" aria-expanded={open} aria-controls={open?menuId:undefined} aria-label={floating?tr(open?'Close navigation menu':'Open navigation menu',open?'إغلاق قائمة التنقل':'فتح قائمة التنقل'):tr('Menu','القائمة')} title={tr('Menu','القائمة')} onClick={()=>setOpen(value=>!value)}>{floating&&open?<X size={22} aria-hidden="true"/>:<WaveMenuIcon/>}</button>
  {open&&<div id={menuId} className="echo-account-dropdown" role="menu" aria-label={tr('Account','الحساب')} onClick={event=>{if(event.target.closest('a,button'))setOpen(false);}}>
   {user?<a ref={first} role="menuitem" href={dashboard}>{badge||<UserRound size={16} aria-hidden="true"/>}<span>{tr('Dashboard','لوحة التحكم')}</span></a>:<a ref={first} role="menuitem" href="/login"><UserRound size={16} aria-hidden="true"/><span>{tr('Log in','تسجيل الدخول')}</span></a>}
   {user&&<div className="echo-account-menu-divider" role="separator" aria-orientation="horizontal"/>}
   {destinations.map(([id,Icon,en,arabic])=><a key={id} role="menuitem" href={PUBLIC_PAGE_PATHS[id]} aria-current={active===id?'location':undefined}><Icon size={16} aria-hidden="true"/><span>{tr(en,arabic)}</span></a>)}
   {user&&<button type="button" role="menuitem" onClick={()=>{setOpen(false);onLogout?.();}}><LogOut size={16} aria-hidden="true"/><span>{tr('Log out','تسجيل الخروج')}</span></button>}
   <div className="echo-account-menu-divider" role="separator" aria-orientation="horizontal"/>
   <button type="button" role="menuitem" className="echo-menu-mixer" onClick={()=>{setOpen(false);if(isMixerAvailable())publishArchiveMixerState(true);}}><SlidersHorizontal size={16} aria-hidden="true"/><span>{tr('Mixer','المازج')}</span></button>
   <a role="menuitem" href={PUBLIC_PAGE_PATHS.room} aria-current={active==='room'?'location':undefined}><Box size={16} aria-hidden="true"/><span>{tr('3D Room','الغرفة ثلاثية الأبعاد')}</span></a>
  </div>}
 </div>;
}
