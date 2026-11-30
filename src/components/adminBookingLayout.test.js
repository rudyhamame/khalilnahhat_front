import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
after(()=>server.close());
const {default:Admin}=await server.ssrLoadModule('/src/components/AdminServicesPanel.jsx');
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
