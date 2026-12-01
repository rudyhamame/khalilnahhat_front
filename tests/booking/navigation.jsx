import React from 'react';import {createRoot} from 'react-dom/client';
import {EventOrderProvider} from '../../src/echo/EventOrderProvider';
import {PhaseBar,PhaseHeading} from '../../src/echo/BookingPhases';
import BookingFooter from '../../src/echo/BookingFooter';
import HomeAvailability from '../../src/echo/HomeAvailability';
import '../../src/styles/reset.css';import '../../src/styles/variables.css';import '../../src/styles/global.css';import '../../src/styles/components.css';
const ar=new URLSearchParams(location.search).has('ar');
createRoot(document.getElementById('root')).render(<div className="echo" data-page="home" data-theme="dark"><header className="echo-header" style={{height:90,position:'static',display:'flex',alignItems:'center',padding:20}}>ECHO · Booking</header><EventOrderProvider frameless lang={{lang:ar?'ar':'en'}} isSessionReady><PhaseBar ar={ar}/><div style={{height:'80vh'}}/><HomeAvailability lang={{lang:ar?'ar':'en'}}/><PhaseHeading id="dj" ar={ar}/><div style={{height:700}}/><PhaseHeading id="additional" ar={ar}/><div style={{height:700}}/><BookingFooter ar={ar}/></EventOrderProvider></div>);
