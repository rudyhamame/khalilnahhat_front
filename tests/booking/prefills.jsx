import React from 'react';
import {createRoot} from 'react-dom/client';
import {EventOrderProvider} from '../../src/echo/EventOrderProvider';
import {useEventOrder} from '../../src/echo/eventOrderContext';
import {submitBooking} from '../../src/lib/submitBooking';
import {contract} from '../../src/lib/eventOrderCore.mjs';
import HomeAvailability from '../../src/echo/HomeAvailability';
import HomeBookingAssistant from '../../src/echo/HomeBookingAssistant';
import BookingCompletionPage from '../../src/echo/BookingCompletionPage';
import '../../src/styles/reset.css';import '../../src/styles/variables.css';import '../../src/styles/global.css';import '../../src/styles/components.css';
const user={id:'prefill-fixture',firstName:'Alex',lastName:'Guest',email:'alex@example.test',phoneNumber:'+14165550123',contactMethod:'email',phoneContact:'call',company:'Test company'};
const auth={onRefreshAccount:async()=>{window.profileReads=(window.profileReads||0)+1;return user;}};
function Content(){const ctx=useEventOrder();window.prefillFixture=ctx;window.trySubmitFixture=()=>submitBooking({draft:ctx,user,storageKey:'migration-test',createRequest:async payload=>{const result=await fetch('/api/service-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!result.ok)throw new Error('Submission unavailable');return result.json();}},{request:async()=>({canonicalOrder:true,schemaVersion:contract.version,idempotentSubmission:true}),upload:async items=>items,unstage:async()=>{}});return new URLSearchParams(location.search).has('completion')?<BookingCompletionPage lang={{lang:'en'}}/>:new URLSearchParams(location.search).has('cart')?<HomeBookingAssistant lang={{lang:'en'}} overlay/>:<HomeAvailability lang={{lang:'en'}}/>;}
createRoot(document.getElementById('root')).render(<div className="echo" data-page="home" data-theme="dark"><main id="echo-main"><EventOrderProvider user={user} token="fixture" lang={{lang:'en'}} auth={auth} isSessionReady frameless><Content/></EventOrderProvider></main></div>);
