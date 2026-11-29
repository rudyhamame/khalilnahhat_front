import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
after(()=>server.close());
const {default:Notice}=await server.ssrLoadModule('/src/echo/SubmittedBookingNotice.jsx');
const {EventOrderContext}=await server.ssrLoadModule('/src/echo/eventOrderContext.js');
const render=(value,ar=false)=>renderToStaticMarkup(createElement(EventOrderContext.Provider,{value},createElement(Notice,{ar})));
test('a successful submission immediately directs the client to manage the booking in the dashboard',()=>{
 const html=render({lastSubmission:{reference:'ECHO-NEW',cleaning:true}});
 assert.match(html,/Your booking request has been sent/);assert.match(html,/view, edit, or delete/);assert.match(html,/ECHO-NEW/);assert.match(html,/href="\/dashboard\/bookings"/);assert.doesNotMatch(html,/mailto:|Every field below|<input|<form/);
});
test('an existing submission links directly to the selected booking and supports Arabic',()=>{
 const html=render({pendingRequest:{id:'saved-booking',requestNumber:'ECHO-SAVED'}},true);
 assert.match(html,/dir="rtl"/);assert.match(html,/href="\/dashboard\/bookings\?booking=saved-booking"/);assert.match(html,/عرض حجزك أو تعديله أو حذفه/);
});
test('an unsent draft does not display a submitted booking message',()=>{assert.equal(render({}), '');});
