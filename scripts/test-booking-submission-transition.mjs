import {createServer} from 'vite';import {chromium} from '@playwright/test';import {mkdir} from 'node:fs/promises';import assert from 'node:assert/strict';import {contract} from '../src/lib/eventOrderCore.mjs';
const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:false,hmr:false},logLevel:'error'});await server.listen();const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
try{for(const width of [427,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});
 await page.route('**/api/**',route=>route.fulfill({json:route.request().url().endsWith('/order-contract')?{canonicalOrder:true,schemaVersion:contract.version,idempotentSubmission:true}:{items:[],catalog:[],equipment:[]}}));
 await page.route('**/dashboard/bookings',route=>route.fulfill({contentType:'text/html',body:'<h1>Booking submitted</h1>'}));
 await page.addInitScript(()=>{window.falseWarning=false;new MutationObserver(()=>{if(document.body?.textContent.includes('Confirm every entry in Booking review before submitting.'))window.falseWarning=true;}).observe(document,{childList:true,subtree:true});});
 const url=`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/submission-transition.html`;
 await page.goto(url);await page.waitForFunction(()=>window.transitionCleared);await page.waitForTimeout(600);
 assert.equal(await page.evaluate(()=>window.falseWarning),false);await page.locator('.booking-sending').waitFor();const box=await page.locator('.booking-details-dialog').boundingBox();assert.ok(box.height<500,JSON.stringify(box));assert.ok(box.x>=0&&box.x+box.width<=width+1);
 await mkdir('artifacts/booking-sending',{recursive:true});await page.screenshot({path:`artifacts/booking-sending/${width}.png`});
 await page.evaluate(()=>window.finishTransition());await page.waitForURL('**/dashboard/bookings');await page.getByRole('heading',{name:'Booking submitted',exact:true}).waitFor();
 await page.goto(url+'?unconfirmed');await page.getByText('Confirm every entry in Booking review before submitting.',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>Boolean(window.transitionCleared)),false);
 console.log(`PASS ${width}px: no false warning during cleanup, compact progress card, redirect after completion; genuinely unconfirmed entries remain blocked`);await page.close();
}}finally{await browser.close();await server.close();}
