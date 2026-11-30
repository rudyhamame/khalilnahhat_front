import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import Dashboard from '../../src/components/DashboardPage';
import {createEventOrder} from '../../src/lib/eventOrderCore.mjs';
import '../../src/styles/reset.css';
import '../../src/styles/variables.css';
import '../../src/styles/global.css';
import '../../src/styles/components.css';
import '../../src/styles/responsive.css';
import '../../src/components/adminWorkspace.css';
const order=createEventOrder();
Object.assign(order.customer,{firstName:'Alex',lastName:'Morgan',email:'alex@example.test',phone:'+14165550123'});
Object.assign(order.event,{type:'wedding',date:'2099-06-20',startTime:'18:00',endTime:'23:00'});
order.music.djRequested=true;order.additional.notes='Keep this event note';
const initial={id:'portrait-test',requestNumber:'ECHO-PORTRAIT',status:'accepted',customerName:'Alex Morgan',customerEmail:'alex@example.test',createdAt:'2026-11-25T12:00:00Z',availabilityConfirmedAt:'2026-11-25T12:30:00Z',quotedAt:'2026-11-25T13:00:00Z',acceptedAt:'2026-11-25T14:00:00Z',expiresAt:'2099-06-20T12:00:00Z',quoteRevision:1,order,items:[{serviceId:'svc-dj',name:'DJ service',quantity:1,unitPrice:1000,lineTotal:1000}],payments:[],subtotal:1000,tax:130,taxPercent:13,total:1130,deposit:300,balance:830,adminNote:'A compact message from Echo',paymentMethods:['etransfer'],etransferEmail:'bookings@example.test',terms:'Please send your deposit.'};
function Fixture(){
 const [request,setRequest]=useState(initial);
 window.bookingFixture={setRequest,next:initial,actions:window.bookingFixture?.actions||[]};
 return <Dashboard user={{firstName:'Alex',email:'alex@example.test'}} activeView="bookings" bookingId="portrait-test" serviceRequests={[request]} onQuoteAction={async(id,action)=>{window.bookingFixture.actions.push(action);if(action==='deposit-sent')setRequest(row=>({...row,depositSentAt:new Date().toISOString()}));}}/>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
