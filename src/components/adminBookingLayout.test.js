import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
after(()=>server.close());
const {default:Admin}=await server.ssrLoadModule('/src/components/AdminServicesPanel.jsx');
const {default:Consultation}=await server.ssrLoadModule('/src/components/BookingConsultationNotice.jsx');
const {bookingPipelineSteps}=await server.ssrLoadModule('/src/components/BookingStatusPipeline.jsx');
test('booking status, field review and conversation remain in their own reachable columns',()=>{
 for(const ar of [false,true]){
  const request={id:'one',status:'pending',createdAt:'2099-01-01T10:00:00Z',availabilityConfirmedAt:'2099-01-01T11:00:00Z',customerName:'Client',customerEmail:'client@example.com',items:[],event:{},journey:{repriceable:true,clientStatus:'available',path:[]},availability:{status:'available',informedAt:'2099-01-01T11:00:00Z'}};
  const html=renderToStaticMarkup(createElement(Admin,{requests:[request],ar}));
  const summary=html.slice(html.indexOf('<aside class="booking-brief-heading'),html.indexOf('<article class="admin-service-request-card'));
  assert.match(summary,/booking-status-band/);assert.match(summary,/booking-summary-main/);assert.match(summary,/aria-current="step"/);
  assert.match(html,/id="admin-booking-details-panel"/);assert.match(html,/class="admin-booking-contact-aside"/);assert.match(html,/meeting-room-chat/);
  assert.doesNotMatch(summary,/meeting-room-chat/);
 }
});

test('meeting invitation becomes a waiting-for-quote notice only after admin confirmation',()=>{
 const request={id:'one',status:'pending',createdAt:'2026-01-01',customerName:'Client',items:[],event:{},availabilityAcceptedAt:'2026-01-02',availability:{status:'available',informedAt:'2026-01-02'},journey:{repriceable:true,clientStatus:'available',path:[]}};
 const before=renderToStaticMarkup(createElement(Consultation,{request}));
 assert.match(before,/Schedule \/ manage meeting/);assert.match(before,/before we prepare your quote/);
 const adminBefore=renderToStaticMarkup(createElement(Admin,{requests:[request]}));
 assert.match(adminBefore,/Confirm meeting done/);assert.doesNotMatch(adminBefore,/>Prepare quote</);
 const completed={...request,meetingCompletedAt:'2026-01-03',journey:{...request.journey,clientStatus:'meeting_completed',canPublishQuote:true}};
 const after=renderToStaticMarkup(createElement(Consultation,{request:completed}));
 assert.match(after,/Meeting completed/);assert.match(after,/Please wait for your quote/);assert.doesNotMatch(after,/Schedule \/ manage meeting/);
 const adminAfter=renderToStaticMarkup(createElement(Admin,{requests:[completed]}));
 assert.match(adminAfter,/>Prepare quote</);assert.doesNotMatch(adminAfter,/Confirm meeting done/);
 assert.deepEqual(bookingPipelineSteps(completed).path.map(step=>step.key),['requested','available','meeting_completed-0']);
});
