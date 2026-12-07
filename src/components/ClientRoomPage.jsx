import {EventOrderProvider} from '../echo/EventOrderProvider';
import Room3D from '../echo/Room3D';
import './clientRoomPage.css';

const lang={lang:'en'};

export default function ClientRoomPage({user,token}){
 return <div className="client-room-page">
  <header className="client-room-heading"><h1>3D Room</h1><p>Explore your event layout. Echo manages equipment placement.</p></header>
  <div className="echo client-room-surface" data-theme="dark">
   <EventOrderProvider frameless user={user} token={token} lang={lang} isSessionReady>
    <Room3D lang={lang}/>
   </EventOrderProvider>
  </div>
 </div>;
}
