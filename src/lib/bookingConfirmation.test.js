import test from 'node:test';
import assert from 'node:assert/strict';
import {createEventOrder,updateOrderField} from './eventOrderCore.mjs';
import {bookingConfirmationHtml} from './bookingConfirmation.js';
test('the PDF confirmation shows the booking, the quote and escapes everything',()=>{
 let order=createEventOrder();order=updateOrderField(order,'event.type','wedding');order=updateOrderField(order,'additional.notes','<script>alert(1)</script> Keep it elegant');
 const request={requestNumber:'ECHO-1001',id:'abc',createdAt:'2026-11-10T15:00:00Z',journey:{label:'Booking confirmed',isBooked:true,showsPrices:true},order,items:[{name:'DJ <Khalil>',quantity:1,unitPrice:1000,lineTotal:1000}],subtotal:1000,discount:0,taxPercent:13,tax:130,total:1130,deposit:300,balance:830};
 const html=bookingConfirmationHtml(request,{now:new Date('2026-11-17T12:00:00Z')});
 assert.match(html,/Booking confirmation/);assert.match(html,/ECHO-1001/);assert.match(html,/\$1,130\.00/);assert.match(html,/Remaining balance/);
 assert.doesNotMatch(html,/<script>alert/);assert.match(html,/&lt;script&gt;/);assert.match(html,/DJ &lt;Khalil&gt;/);
 assert.match(bookingConfirmationHtml({...request,journey:{label:'In review',isBooked:false,showsPrices:false}}),/Booking request summary/);
});
test('the PDF confirmation carries the Echo logo, loaded from the site origin',()=>{
 const html=bookingConfirmationHtml({requestNumber:'ECHO-1',journey:{label:'Submitted'}},{origin:'https://example.test'});
 assert.match(html,/<img class="logo" src="https:\/\/example\.test\/echo\/echo-event-entertainment-transparent\.webp" alt="Echo Event Entertainment">/);
});
test('the PDF leaves out the Photos and shared-files sections',()=>{
 const url='https://res.cloudinary.com/demo/image/upload/v1/khalil/ref.jpg';
 const order={references:{photos:[{url,name:'Stage <idea>.jpg',comment:'Like this'},{url:'https://evil.example/x.jpg',name:'bad.jpg'}]}};
 const request={requestNumber:'ECHO-2',journey:{label:'Submitted'},order};
 const html=bookingConfirmationHtml(request,{images:{[url.replace('/upload/','/upload/w_900,c_limit,q_auto,f_jpg/')]:'data:image/jpeg;base64,AAAA'}});
 assert.doesNotMatch(html,/<h2>Photos<\/h2>|Documents and shared files|data:image\/jpeg|evil\.example/);
});


test('Arabic print uses RTL, localized status, sections, totals and overnight times without changing client content',()=>{
 const order=createEventOrder();Object.assign(order.event,{type:'other',title:'My original event',date:'2099-06-20',startTime:'20:00',endTime:'01:00'});
 order.music.djRequested=true;order.additional.notes='<script>unsafe</script> My original note';
 const request={status:'confirmed',requestNumber:'ECHO-AR',journey:{label:'Booking confirmed',isBooked:true,showsPrices:true},order,items:[{name:'Original equipment',quantity:2,unitPrice:10,lineTotal:20}],total:20};
 const html=bookingConfirmationHtml(request,{ar:true});
 for(const value of ['lang="ar"','dir="rtl"','تأكيد الحجز','خدمات إيكو','تم تأكيد حجزك','الرصيد المتبقي','اليوم التالي','My original event','My original note','&lt;script&gt;'])assert.ok(html.includes(value),value);
 assert.doesNotMatch(html,/<script>|Remaining balance|Booking confirmation|Rental services and equipment/);
});

test('the print layout includes page numbers, repeated detail headings and a clear quote breakdown',()=>{
 const html=bookingConfirmationHtml({id:'print-test',journey:{showsPrices:true},items:[{name:'Speaker',quantity:2,unitPrice:75,lineTotal:150}],total:150,deposit:50,balance:100});
 for(const marker of ['size:A4','counter(page)','counter(pages)','table-header-group','quote-table','Quote &amp; payment summary','Prepared for','class="balance"'])assert.ok(html.includes(marker),marker);
 const hidden=bookingConfirmationHtml({id:'private',journey:{showsPrices:false},items:[{name:'Unpublished service',quantity:1,unitPrice:98765,lineTotal:98765}],total:98765});
 assert.doesNotMatch(hidden,/Unpublished service|98,765|class="totals"/);
});

test('the PDF uses the live ledger after full payment, including refunds and voids',()=>{
 const request={status:'confirmed',journey:{isBooked:true,showsPrices:true},id:'paid',total:1130,balance:830,deposit:300,items:[],payments:[{id:'receipt-deposit',kind:'deposit',method:'etransfer',reference:'TRANSFER-1',amountCents:30000,paidAt:'2026-11-30T12:00:00Z'},{id:'receipt-final',kind:'balance',method:'bank_transfer',reference:'TRANSFER-2',amountCents:83000,paidAt:'2026-11-30T13:00:00Z'},{id:'voided',voided:true,amountCents:999999}]};
 const html=bookingConfirmationHtml(request);
 assert.match(html,/paid in full/i);assert.match(html,/Remaining balance<\/td><td class="num">\$0\.00/);assert.match(html,/Payments received<\/td><td class="num">\$1,130\.00/);assert.match(html,/receipt-final/);assert.match(html,/TRANSFER-2/);assert.doesNotMatch(html,/voided|9,999\.99/);
 const refunded=bookingConfirmationHtml({...request,payments:[...request.payments,{id:'refund',kind:'refund',amountCents:-10000,paidAt:'2026-11-30T14:00:00Z'}]});assert.match(refunded,/Remaining balance<\/td><td class="num">\$100\.00/);assert.doesNotMatch(refunded,/paid in full/i);
});
