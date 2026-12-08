import {useState} from 'react';
import BookingRoom from './BookingRoom';
import {eventTypeLabel} from '../lib/eventTypeLabel';
import {EventOrderProvider} from '../echo/EventOrderProvider';
import Room3D from '../echo/Room3D';
import './clientRoomPage.css';

const lang={lang:'en'};

export default function ClientRoomPage({user,token,requests=[],bookingId=''}){
 const [selected,setSelected]=useState(()=>bookingId||new URLSearchParams(window.location.search).get('booking')||'');
 const request=requests.find(item=>item.id===selected)||requests[0];
 if(request)return <div className="client-room-page">{requests.length>1&&<label className="client-room-booking">Booking <select value={request.id} onChange={event=>setSelected(event.target.value)}>{requests.map(item=><option key={item.id} value={item.id}>{item.order?.event?.title||eventTypeLabel(item.order?.event?.type)||item.customerName} · {item.order?.event?.date||item.event?.eventDate||''}</option>)}</select></label>}<BookingRoom key={request.id} request={request} token={token}/></div>;
 return <div className="client-room-page">
  <div className="echo client-room-surface" data-theme="dark">
   <EventOrderProvider frameless user={user} token={token} lang={lang} isSessionReady>
    <Room3D lang={lang}/>
   </EventOrderProvider>
  </div>
 </div>;
}
