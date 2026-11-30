import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});
after(()=>vite.close());
const {default:Dashboard,DepositInstructions}=await vite.ssrLoadModule('/src/components/DashboardPage.jsx');
const {clientBookingJourney}=await vite.ssrLoadModule('/src/lib/clientBookingJourney.js');
const request={id:'test-deposit',requestNumber:'ECHO-TEST',status:'accepted',createdAt:'2099-01-01T12:00:00Z',quotedAt:'2099-01-02T12:00:00Z',acceptedAt:'2099-01-03T12:00:00Z',items:[],deposit:1004.8,total:5000,payments:[],paymentOptions:['etransfer'],etransferEmail:'payments@example.test'};
request.journey=clientBookingJourney(request);
test('deposit card presents only configured methods and avoids promising details already provided',()=>{
 const html=renderToStaticMarkup(createElement(DepositInstructions,{request}));
 assert.match(html,/\$1,004\.80/);assert.match(html,/E-transfer/);assert.match(html,/payments@example.test/);
 assert.doesNotMatch(html,/We will send you|cheque|bank transfer/);
 assert.doesNotMatch(html,/Cash is not accepted/);assert.match(html,/once we record your deposit/);
 const empty=renderToStaticMarkup(createElement(DepositInstructions,{request:{...request,paymentOptions:[],etransferEmail:''}}));
 assert.match(empty,/We will send you the payment details shortly/);
});
test('accepted client timeline includes the compact deposit instructions in its step',()=>{
 const html=renderToStaticMarkup(createElement(Dashboard,{user:{firstName:'Test'},activeView:'bookings',serviceRequests:[request],lang:'en'}));
 assert.match(html,/data-step="quote_accepted"[\s\S]*?booking-deposit-card is-compact[\s\S]*?payments@example.test[\s\S]*?<\/li>/);
});

test('client Deposit tab follows Quote, targets its own panel, and waits for acceptance',async()=>{
 const {default:Header}=await vite.ssrLoadModule('/src/components/BookingPageHeader.jsx');
 const accepted=renderToStaticMarkup(createElement(Header,{idPrefix:'client-booking',value:'deposit',showDeposit:true,hasDeposit:true}));
 assert.match(accepted,/client-booking-quote-tab[\s\S]*client-booking-deposit-tab[\s\S]*client-booking-files-tab/);
 assert.match(accepted,/id="client-booking-deposit-tab" aria-selected="true" aria-controls="client-booking-deposit-panel"/);
 const pending=renderToStaticMarkup(createElement(Header,{showDeposit:true}));
 assert.match(pending,/id="booking-deposit-tab"[^>]*disabled/);
 const admin=renderToStaticMarkup(createElement(Header,{}));assert.doesNotMatch(admin,/deposit-tab/);
 const html=renderToStaticMarkup(createElement(Dashboard,{user:{firstName:'Test'},activeView:'bookings',serviceRequests:[request],lang:'en'}));
 assert.match(html,/id="client-booking-deposit-panel" aria-labelledby="client-booking-deposit-tab"/);
 assert.doesNotMatch(html.match(/id="client-booking-quote-panel"[\s\S]*?<\/aside>/)?.[0]||'',/booking-deposit-card/);
});

test('client can report a sent deposit and sees pending verification instead of a second send button',()=>{
 const before=renderToStaticMarkup(createElement(DepositInstructions,{request,onQuoteAction(){}}));
 assert.match(before,/I sent the deposit/);
 const sent={...request,depositSentAt:'2099-01-04T12:00:00Z'};sent.journey=clientBookingJourney({...sent,journey:undefined});
 const after=renderToStaticMarkup(createElement(DepositInstructions,{request:sent,onQuoteAction(){}}));
 assert.doesNotMatch(after,/I sent the deposit/);assert.match(after,/Waiting for the admin to verify receipt and record it/);
 const html=renderToStaticMarkup(createElement(Dashboard,{user:{firstName:'Test'},activeView:'bookings',serviceRequests:[sent],lang:'en'}));
 assert.match(html,/data-step="deposit_sent"/);assert.match(html,/You sent the deposit/);
 assert.doesNotMatch(html,/data-step="deposit_paid"/);
});

test('withdrawal disappears after reported or recorded deposits even with an older server permission',async()=>{
 const {default:Actions}=await vite.ssrLoadModule('/src/components/ClientBookingHeaderActions.jsx');
 const unpaid={...request,journey:{...request.journey,clientCancellable:true}};
 assert.match(renderToStaticMarkup(createElement(Actions,{request:unpaid})),/Withdraw booking/);
 for(const patch of [{depositSentAt:'2099-01-04T12:00:00Z'},{payments:[{amountCents:1000,voided:false}]},{status:'confirmed',journey:{...unpaid.journey,isBooked:true}}]){
  const html=renderToStaticMarkup(createElement(Actions,{request:{...unpaid,...patch}}));
  assert.doesNotMatch(html,/Withdraw booking/);assert.match(html,/Download as PDF/);
 }
});
