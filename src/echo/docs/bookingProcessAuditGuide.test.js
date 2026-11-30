import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {bookingProcessAuditGuide,bookingProcessAuditGuideRoute} from './bookingProcessAuditGuide.js';
import contract from '../../lib/bookingJourneyContract.json' with {type:'json'};
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});after(()=>vite.close());
test('Booking Audit is accessible in Echo Docs and documents every current journey milestone',async()=>{
 const {default:Guide}=await vite.ssrLoadModule('/src/echo/ServiceOperationsGuide.jsx');
 const html=renderToStaticMarkup(createElement(Guide,{search:new URL(bookingProcessAuditGuideRoute,'https://example.invalid').search}));
 assert.match(html,/Booking Audit/);assert.match(html,/Booking — End-to-end Audit/);assert.match(html,/client withdrawal is refused/);
 const rows=bookingProcessAuditGuide.sections.find(section=>section.id==='journey').blocks.find(block=>block.type==='table').rows;
 assert.deepEqual(rows.map(row=>row[0]),contract.clientPath);
 assert.match(html,/deposit_sent/);assert.match(html,/production email delivery/);
});
