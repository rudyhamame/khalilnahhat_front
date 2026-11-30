import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {ClipboardList} from 'lucide-react';
import {useEventOrder} from './eventOrderContext';
import {treeAtomProgress} from '../lib/treeAtoms';
import {PUBLIC_PAGE_PATHS} from '../lib/publicPages';
import './bookingCart.css';

// Header, review and footer count the same applicable Booking Tree atoms.
export function bookingProgress(order){
 const atoms=treeAtomProgress(order);
 return {count:atoms.filter(atom=>atom.done).length,total:atoms.length};
}

// Header "Booking n/total" button. The data atoms live in one place only: the Booking review column on the Echo AI page.
export default function BookingCart({ar=false}){
 const ctx=useEventOrder(),tr=(en,arabic)=>ar?arabic:en;
 const [slot,setSlot]=useState(null);
 useEffect(()=>{setSlot(document.getElementById('echo-header-cart'));},[]);
 const order=ctx?.order;
 const {count,total}=bookingProgress(order);
 if(!count&&!slot)return null;
 const inNav=Boolean(slot?.closest('.echo-header-nav'));
 return createPortal(<div className={`home-booking-cart${slot?' is-in-header':''}${count?'':' is-empty'}`} dir={ar?'rtl':'ltr'}><a href={PUBLIC_PAGE_PATHS.booking} className={inNav?'echo-header-nav-button':'home-booking-cart-button echo-icon-button'} aria-label={`${tr('Booking review','مراجعة الحجز')} · ${count}/${total}`} data-tooltip={tr('Booking review','مراجعة الحجز')}><ClipboardList size={20} strokeWidth={1.8} aria-hidden="true"/>{inNav&&<span aria-hidden="true">{tr('Booking','الحجز')}</span>}{count>0&&<span className="booking-cart-count" aria-hidden="true">{count}/{total}</span>}</a></div>,slot||document.body);
}
