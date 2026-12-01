import React from 'react';import {createRoot} from 'react-dom/client';import BookingReceiptNotice from '../../src/echo/BookingReceiptNotice';
import '../../src/styles/reset.css';import '../../src/styles/variables.css';import '../../src/styles/global.css';import '../../src/styles/components.css';import '../../src/styles/responsive.css';import '../../src/components/adminWorkspace.css';
createRoot(document.getElementById('root')).render(<BookingReceiptNotice ar={new URLSearchParams(location.search).has('ar')}/>);
