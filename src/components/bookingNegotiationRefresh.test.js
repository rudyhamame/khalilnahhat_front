import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {offerInCurrentCycle} from '../lib/bookingQuoteCycle.js';

// Exercise the component's actual draft hooks across successive polling renders.
// No DOM, account, API request or offer submission is needed.
const source=readFileSync(new URL('./BookingNegotiation.jsx',import.meta.url),'utf8');
function mount(name,end,returned){
 const start=source.indexOf(`function ${name}(`),body=source.slice(start,source.indexOf(end,start));
 const slots=[],dependencies=[];let cursor=0,pending=[];
 const component=vm.runInNewContext(`(${body}return {${returned}};})`,{
  offerInCurrentCycle,bookingText:text=>text,bookingMoney:value=>value,useTree:()=>({catalog:[],equipment:[]}),
  useState:initial=>{const at=cursor++;if(!(at in slots))slots[at]=initial;return [slots[at],value=>{slots[at]=typeof value==='function'?value(slots[at]):value;}];},
  useEffect:(callback,deps)=>{const at=cursor++;if(!dependencies[at]||deps.some((value,i)=>!Object.is(value,dependencies[at][i])))pending.push(callback);dependencies[at]=deps;},
 });
 return request=>{cursor=0;component({request});for(const effect of pending)effect();pending=[];cursor=0;return component({request});};
}
const booking=()=>({id:'booking-a',quoteRevision:2,negotiationRevision:0,items:[{serviceId:'svc-dj',quantity:1,unitPrice:1000}]});
for(const existingOffer of [false,true])test(`client ${existingOffer?'offer edit':'new offer'} keeps typed prices and message on repeated refreshes`,()=>{
 const render=mount('BookingNegotiation',' // The Negotiate button','rows,message,setRows,setMessage');
 let request=booking();
 if(existingOffer)request={...request,negotiationRevision:1,negotiation:{revision:1,items:[{serviceId:'svc-dj',quantity:1,unitPrice:900}],message:'Saved offer'}};
 let draft=render(request);draft.setRows(rows=>rows.map(row=>({...row,unitPrice:'875.50'})));draft.setMessage('My unsent message');
 for(let i=0;i<5;i++){
  request=JSON.parse(JSON.stringify({...request,updatedAt:`refresh-${i}`}));draft=render(request);
  assert.equal(draft.rows[0].unitPrice,'875.50');assert.equal(draft.message,'My unsent message');
 }
 // A real saved revision must still replace the old draft.
 request={...request,quoteRevision:3,negotiationRevision:2,negotiation:null,items:[{serviceId:'svc-dj',quantity:1,unitPrice:800}]};
 draft=render(request);assert.equal(draft.rows[0].unitPrice,800);assert.equal(draft.message,'');
 draft.setMessage('Old booking draft');draft=render({...request,id:'booking-b'});assert.equal(draft.message,'');
});
test('admin reply prices survive refreshed offer objects and reset for another offer or booking',()=>{
 const render=mount('OfferReviewButton',' if(!offerInCurrentCycle','draftPrices,setDraftPrices');
 const request={...booking(),negotiation:{revision:1,teamPrices:{'svc-dj':900}}};
 let draft=render(request);draft.setDraftPrices({'svc-dj':'850'});
 for(let i=0;i<5;i++){draft=render(JSON.parse(JSON.stringify(request)));assert.equal(draft.draftPrices['svc-dj'],'850');}
 draft=render({...request,negotiation:{revision:2,teamPrices:{'svc-dj':875}}});assert.equal(draft.draftPrices['svc-dj'],875);
 draft.setDraftPrices({'svc-dj':'820'});draft=render({...request,id:'booking-b'});assert.equal(draft.draftPrices['svc-dj'],900);
});
