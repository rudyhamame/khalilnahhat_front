import {applyBookingPatches} from '../../src/lib/bookingModificationDraft';
import {clientBookingJourney} from '../../src/lib/clientBookingJourney';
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
order.music.djRequested=true;order.rental.requested=true;order.equipment=[{id:'speaker',name:'Wireless loudspeaker with long equipment name',quantity:3},{id:'microphone',name:'Wireless microphone',quantity:2}];order.additional.notes='Keep this event note';
const initial={id:'portrait-test',requestNumber:'ECHO-PORTRAIT',status:'accepted',customerName:'Alex Morgan',customerEmail:'alex@example.test',createdAt:'2026-11-25T12:00:00Z',availabilityConfirmedAt:'2026-11-25T12:30:00Z',quotedAt:'2026-11-25T13:00:00Z',acceptedAt:'2026-11-25T14:00:00Z',expiresAt:'2099-06-20T12:00:00Z',quoteRevision:1,order,items:[{serviceId:'svc-dj',name:'DJ service',quantity:1,unitPrice:1000,lineTotal:1000},{serviceId:'svc-rental',name:'Equipment Rental',quantity:1,unitPrice:450,lineTotal:450},{serviceId:'speaker',name:'Wireless loudspeaker with long equipment name',quantity:3,unitPrice:120,lineTotal:360},{serviceId:'microphone',name:'Wireless microphone',quantity:2,unitPrice:45,lineTotal:90}],payments:[],subtotal:1450,tax:188.5,taxPercent:13,total:1638.5,deposit:300,balance:1338.5,adminNote:'A compact message from Echo',paymentOptions:['etransfer'],etransferEmail:'bookings@example.test',terms:'Please send your deposit.'};
function Fixture(){
 const [request,setRequest]=useState(initial);
 window.bookingFixture={fail:window.bookingFixture?.fail,setRequest,next:initial,latest:()=>window.latestBookingOverride||({...request,journey:clientBookingJourney(request)}),actions:window.bookingFixture?.actions||[]};
 return <Dashboard user={{firstName:'Alex',email:'alex@example.test'}} activeView="bookings" bookingId="portrait-test" serviceRequests={[request]} onQuoteAction={async(id,action,body)=>{if(window.bookingFixture.fail)throw Error('Action failed');window.bookingFixture.actions.push(action);if(action==='accept')setRequest(row=>({...row,status:'accepted',acceptedAt:new Date().toISOString()}));if(action==='order-edit')setRequest(row=>({...row,order:applyBookingPatches(row.order,body.patches)}));if(action==='deposit-sent')setRequest(row=>({...row,depositSentAt:new Date().toISOString()}));}}/>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
