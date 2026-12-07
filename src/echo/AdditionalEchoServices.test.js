import {test,after} from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'vite';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});after(()=>server.close());
const {EchoServiceChoice}=await server.ssrLoadModule('/src/echo/AdditionalEchoServices.jsx');
const service={id:'event-coordination',name:'Event Coordination',nameAr:'تنسيق الفعاليات',description:'Coordinate your event.',descriptionAr:'تنسيق تفاصيل فعاليتك.',imageUrl:'/echo/event.webp',icon:'building'};
test('added services use the primary BookingStep layout and service-specific choice buttons',()=>{
 const html=renderToStaticMarkup(createElement(EchoServiceChoice,{service,onChange(){}}));
 assert.match(html,/booking-step is-card-left dj-service-step offered-service-step/);assert.match(html,/Would you like Event Coordination at your event/);assert.match(html,/Yes, add Event Coordination/);assert.match(html,/No, skip this service/);assert.match(html,/data-booking-atom="music.serviceChoices.event-coordination.requested"/);assert.match(html,/data-service-id="event-coordination"/);assert.match(html,/dj-service-hero offered-service-hero/);
 assert.doesNotMatch(html,/MORE ECHO SERVICES|Make the event your own|type="checkbox"/);
});
test('selected and locked services retain their saved state and support Arabic',()=>{
 const html=renderToStaticMarkup(createElement(EchoServiceChoice,{service,choice:{requested:true},locked:true,ar:true,index:1,onChange(){}}));
 assert.match(html,/booking-step is-card-right/);assert.match(html,/تنسيق الفعاليات/);assert.match(html,/تنسيق تفاصيل فعاليتك/);assert.match(html,/aria-pressed="true" disabled=""/);assert.match(html,/dir="rtl"/);
});
