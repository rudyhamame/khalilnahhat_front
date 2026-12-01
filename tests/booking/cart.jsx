import React,{useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import HomeBookingAssistant from '../../src/echo/HomeBookingAssistant';
import {EventOrderContext} from '../../src/echo/eventOrderContext';
import {createEventOrder} from '../../src/lib/eventOrderCore.mjs';
import {prepareBookingDraftEdit,protectDraftPatch} from '../../src/lib/bookingDraftEdits';
import '../../src/styles/reset.css';
import '../../src/styles/variables.css';
import '../../src/styles/global.css';
import '../../src/styles/components.css';
import '../../src/styles/responsive.css';
const initial=createEventOrder();Object.assign(initial.customer,{firstName:'Alex',lastName:'Guest',email:'alex@example.test',phone:'+14165550123',contactMethod:'email',phoneContact:'call'});Object.assign(initial.event,{type:'wedding',date:'2099-06-20',startTime:'18:00',endTime:'23:00',guestCount:150});Object.assign(initial.event.venue,{name:'Test Hall',address:'123 Main Street',city:'Toronto',province:'Ontario',country:'Canada',postalCode:'M1B 1B1',setting:'indoor'});initial.music.djRequested=true;initial.music.mcRequested=false;initial.rental.requested=false;initial.additional.notes='My original note';
function Fixture(){
 const [order,setOrder]=useState(initial),ref=useRef(order);ref.current=order;
 const editDraft=(patch,{source='manual'}={})=>{const result=prepareBookingDraftEdit(ref.current,patch,{source});ref.current=result.order;setOrder(result.order);return result;};
 const signedIn=new URLSearchParams(location.search).has('signedIn');
 const ctx={user:signedIn?{id:'test',email:'alex@example.test'}:null,token:signedIn?'fixture':null,order,getOrder:()=>ref.current,editDraft,setField:(path,value)=>editDraft([{path,value}]),commitAi:async(patch,{baseOrder}={})=>{const guarded=protectDraftPatch(baseOrder,ref.current,patch);return {...editDraft(guarded.patch,{source:'ai'}),saved:guarded.patch.length>0};},draftId:'cart-test',revision:0,assistantRequest:0,draftEditable:true,cloudReady:true,signedIn,saveState:'guest-saved',isSessionReady:true,openAssistant(){},reviewDraft(){},save:async()=>true};
 window.cartFixture={edit:editDraft,getOrder:ctx.getOrder};
 return <div className="echo" data-page="home" data-theme="dark"><main id="echo-main"><EventOrderContext.Provider value={ctx}><HomeBookingAssistant lang={{lang:'en'}} overlay/></EventOrderContext.Provider></main></div>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
