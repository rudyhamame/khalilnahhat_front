import React from 'react';
import {createRoot} from 'react-dom/client';
import AdminServicesPanel from '../../src/components/AdminServicesPanel';
import Dashboard from '../../src/components/DashboardPage';
import {createEventOrder} from '../../src/lib/eventOrderCore.mjs';
import '../../src/styles/reset.css';
import '../../src/styles/variables.css';
import '../../src/styles/global.css';
import '../../src/styles/components.css';
import '../../src/styles/responsive.css';
import '../../src/components/adminWorkspace.css';
const requests=['one','two'].map((id,index)=>{
 const order=createEventOrder();Object.assign(order.customer,{firstName:'Room',lastName:id,email:`${id}@example.test`});
 Object.assign(order.event,{type:index?'birthday':'wedding',date:'2099-06-20',guestCount:20});
 order.equipment=[{id:'speaker',name:'Speaker',quantity:index?2:1}];order.services=['rental'];
 return {id:`room-${id}`,requestNumber:`ECHO-${id.toUpperCase()}`,customerName:`Room ${id}`,customerEmail:`${id}@example.test`,order,status:'pending',createdAt:'2026-12-08T12:00:00Z',items:[{serviceId:'speaker',name:'Speaker',quantity:index?2:1}],journey:{clientStatus:'pending',step:0,repriceable:false,branches:{}}};
});
const client=new URLSearchParams(location.search).has('client');
createRoot(document.getElementById('root')).render(client?<Dashboard user={{_id:'client'}} serviceRequests={requests} authToken="fixture" activeView={new URLSearchParams(location.search).has('standalone')?'room':'bookings'} bookingId="room-one" onQuoteAction={async()=>({})}/>:<div className="admin-workspace" style={{height:'100%',display:'block'}}><main className="aw-main" style={{height:'100%'}}><div className="aw-content"><AdminServicesPanel requests={requests} token="fixture" onQuoteAction={async()=>({})} onPublishQuote={async()=>({})}/></div></main></div>);
