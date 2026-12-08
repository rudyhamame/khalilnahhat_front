import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {createEventOrder} from '../src/lib/eventOrderCore.mjs';

const server=await createServer({server:{host:'127.0.0.1',port:5206,strictPort:false,hmr:false},logLevel:'error'});
await server.listen();
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const key='echo-event-order:v1:prefill-fixture',oldId='00000000-0000-4000-8000-000000000004';
try{
 for(const view of ['cart','completion']){
  const page=await browser.newPage();let account=null,writes=0,submissions=0;
  const local=createEventOrder();local.event.type='wedding';local.event.date='2099-06-20';local.event.venue.name='Local recovery hall';
  await page.addInitScript(({key,oldId,local})=>{
   if(sessionStorage.getItem('local-recovery-fixture'))return;
   sessionStorage.setItem('local-recovery-fixture','1');
   localStorage.setItem(key,JSON.stringify(local));localStorage.setItem(key+':draft-id',oldId);
  },{key,oldId,local});
  await page.route('**/api/**',async route=>{
   const req=route.request();
   if(req.url().includes('/event-draft')){
    if(req.method()==='DELETE'){account=null;return route.fulfill({json:{removed:true,conversationRemoved:true}});}
    if(req.method()==='PUT'){
     writes++;
     if(writes===1)return route.fulfill({status:503,json:{message:'Save unavailable'}});
     const body=req.postDataJSON();assert.notEqual(body.draftId,oldId,'explicit recovery must not reuse a retired id');
     account={...body,version:body.version+1};return route.fulfill({json:{item:account}});
    }
    return route.fulfill({json:{item:account}});
   }
   if(req.url().endsWith('/service-requests')&&req.method()==='POST')submissions++;
   return route.fulfill({json:{items:[],catalog:[],equipment:[],messages:[],slots:[]}});
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/prefills.html?${view}=1`);
  const restore=page.getByRole('button',{name:'Restore browser draft',exact:true});await restore.waitFor();
  assert.equal(await page.evaluate(()=>window.prefillFixture.draftEditable),false);
  assert.equal(await page.evaluate(()=>window.prefillFixture.save()),false,'normal saving cannot overwrite a pending recovery copy');
  await page.waitForTimeout(600);assert.equal(writes,0,'an empty server must not automatically recreate a draft');
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).event.venue.name,key),'Local recovery hall');
  await page.reload();await restore.waitFor();assert.equal(writes,0,'backup survives a fresh page load');
  await restore.click();await page.waitForFunction(()=>window.prefillFixture.saveState==='account-failed');
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).event.venue.name,key),'Local recovery hall','failed restore keeps backup');
  await restore.click();await page.waitForFunction(()=>!window.prefillFixture.recoverableAccount&&window.prefillFixture.getOrder().event.venue.name==='Local recovery hall');
  assert.equal(account.order.event.venue.name,'Local recovery hall');assert.equal(submissions,0);
  account=null;await page.reload();await restore.waitFor();
  assert.equal(await page.evaluate(()=>window.prefillFixture.clear(true)),true,'explicit deletion remains available');
  assert.equal(await page.evaluate(()=>Boolean(window.prefillFixture.recoverableAccount)),false,'explicit deletion retires the recovery prompt too');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
  console.log(`PASS ${view}: empty database preserves browser backup across reload and failed restore; explicit recovery saves under a new id without submitting`);
  await page.close();
 }
}finally{await browser.close();await server.close();}
