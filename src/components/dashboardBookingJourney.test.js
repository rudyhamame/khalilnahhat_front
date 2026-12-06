import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import contract from '../lib/bookingJourneyContract.json' with {type:'json'};

test('both dashboards render every snapshot from the real client/admin HTTP journey',{
 skip:!process.env.ECHO_BOOKING_QA_SNAPSHOTS&&'Run npm run test:booking-journey to generate isolated API snapshots',
},async t=>{
 const evidence=JSON.parse(await fs.readFile(process.env.ECHO_BOOKING_QA_SNAPSHOTS,'utf8'));
 assert.equal(evidence.database,'echo_isolated_booking_journey');assert.deepEqual(evidence.externalRequests,[]);
 const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
 t.after(()=>server.close());
 const {default:Client}=await server.ssrLoadModule('/src/components/DashboardPage.jsx');
 const {default:Admin}=await server.ssrLoadModule('/src/components/AdminServicesPanel.jsx');
 for(const stage of evidence.stages){
  for(const ar of [false,true]){
   const client=renderToStaticMarkup(createElement(Client,{user:{firstName:'Client',email:'client@booking-qa.invalid'},activeView:'bookings',serviceRequests:[stage.client],lang:ar?'ar':'en',authToken:'isolated-test-session'}));
   const admin=renderToStaticMarkup(createElement(Admin,{requests:[stage.admin],ar,token:'isolated-test-session'}));
   for(const [role,html] of [['client',client],['admin',admin]]){
    assert.match(html,/booking-status-band/,`${stage.stage}: ${role} timeline`);
    assert.ok(html.includes(stage[role].requestNumber),`${stage.stage}: ${role} booking identity`);
    assert.match(html,/meeting-room-chat/,`${stage.stage}: ${role} conversation`);
    assert.doesNotMatch(html,/OPENAI_API_KEY|DASHSCOPE_API_KEY|passwordHash|sessionTokenHash/);
   }
   if(stage.expected==='requested'&&!stage.client.modifiedAt){
    assert.ok(!stage.client.items.some(item=>item.unitPrice!=null),'unpublished client prices are omitted by the API');
   }
   if(stage.expected==='quote_accepted'){
    for(const html of [client,admin])assert.equal((html.match(/data-step="quote_accepted"/g)||[]).length,1,'acceptance is one real step');
   }
   if(stage.expected==='deposit_sent'){for(const html of [client,admin])assert.match(html,/data-step="deposit_sent"/);assert.equal(stage.client.journey.isBooked,false);}
   if(['deposit_paid','booked','paid_in_full'].includes(stage.expected)){
    for(const html of [client,admin])assert.match(html,/data-step="deposit_paid"/);
   }
   if(['booked','paid_in_full'].includes(stage.expected))for(const html of [client,admin])assert.match(html,/data-step="booked"/);
   if(stage.expected==='paid_in_full'){
    assert.ok(client.includes(contract.clientStages.paid_in_full.label));
    assert.ok(admin.includes(ar?contract.clientStages.paid_in_full.adminLabelAr:contract.clientStages.paid_in_full.adminLabel));
   }
  }
  t.diagnostic(`PASS: ${stage.stage} rendered for English client and English/Arabic admin`);
 }
 assert.equal(evidence.stages.length,17);
});
