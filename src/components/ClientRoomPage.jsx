import {EventOrderProvider} from '../echo/EventOrderProvider';
import Room3D from '../echo/Room3D';
import './clientRoomPage.css';

const lang={lang:'en'};

export default function ClientRoomPage({user,token}){
 return <div className="client-room-page">
  <div className="echo client-room-surface" data-theme="dark">
   <EventOrderProvider frameless user={user} token={token} lang={lang} isSessionReady>
    <Room3D lang={lang}/>
   </EventOrderProvider>
  </div>
 </div>;
}
