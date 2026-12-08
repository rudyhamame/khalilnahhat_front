import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {createServer} from 'vite';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});after(()=>vite.close());
const {default:Dashboard}=await vite.ssrLoadModule('/src/components/DashboardPage.jsx');
const {default:AdminServices}=await vite.ssrLoadModule('/src/components/AdminServicesPanel.jsx');
const request={id:'one',status:'quoted',createdAt:'2026-12-01T12:00:00Z',quotedAt:'2026-12-01T13:00:00Z',quoteRevision:1,total:100,deposit:20,items:[{serviceId:'svc-dj',name:'DJ service',category:'service',quantity:1,unitPrice:100}],journey:{showsPrices:true,awaitingClient:true,repriceable:true,canPublishQuote:true,clientStatus:'quote_ready',canNegotiate:true,branches:{}},negotiation:{revision:1,items:[{serviceId:'svc-dj',unitPrice:80,quantity:1}],message:'Old offer'},negotiationHistory:[]};
test('clients can review and accept quotes but cannot negotiate even with legacy offers or stale server flags',()=>{
 const html=renderToStaticMarkup(createElement(Dashboard,{user:{firstName:'Test'},activeView:'bookings',bookingId:'one',serviceRequests:[request],onQuoteAction(){}}));
 assert.match(html,/ACCEPT QUOTE/);assert.match(html,/DECLINE QUOTE/);assert.match(html,/View quote/);
 assert.doesNotMatch(html,/Negotiate the price|Edit your offer|booking-negotiation|My offer/);
});
test('admin quote editor has no offer review, adoption, reply-price or counteroffer controls',()=>{
 const html=renderToStaticMarkup(createElement(AdminServices,{requests:[request],onQuoteAction(){},onPublishQuote(){}}));
 assert.doesNotMatch(html,/Review offer|Use client|Modify offer|Client.offer|Admin reply/);
});
