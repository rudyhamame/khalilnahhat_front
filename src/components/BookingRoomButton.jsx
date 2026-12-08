import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Box} from 'lucide-react';
import './bookingRoom.css';
const BookingRoom=lazy(()=>import('./BookingRoom'));

function RoomDialog({request,token,admin,ar,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{
  // Workspace routes scale html to 90%; viewport units must compensate for that scale.
  const zoom=node=>Number.parseFloat(getComputedStyle(node).zoom)||1;
  dialog.current.style.setProperty('--booking-room-root-zoom',String(zoom(document.documentElement)*zoom(document.body)));
  dialog.current.showModal();
 },[]);
 // All exits go through the editor so unsaved placement changes can be kept.
 return createPortal(<dialog ref={dialog} className="booking-room-dialog" aria-label={ar?'غرفة الحجز ثلاثية الأبعاد':'Booking 3D room'} onCancel={event=>{event.preventDefault();dialog.current.querySelector('.booking-room-actions .secondary-button')?.click();}}><Suspense fallback={<p role="status">Loading the booking room… <button type="button" onClick={onClose}>Back to booking</button></p>}><BookingRoom request={request} token={token} admin={admin} ar={ar} onClose={onClose}/></Suspense></dialog>,document.body);
}

export default function BookingRoomButton({request,token,admin=false,ar=false}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="booking-page-export booking-room-open" onClick={()=>setOpen(true)} disabled={!request}><Box size={15} aria-hidden="true"/>{ar?'الغرفة ثلاثية الأبعاد':'3D Room'}</button>{open&&request&&<RoomDialog key={request.id} request={request} token={token} admin={admin} ar={ar} onClose={()=>setOpen(false)}/>}</>;
}
