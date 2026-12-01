import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=await createServer({server:{host:'127.0.0.1',port:5198,strictPort:false,hmr:false},logLevel:'error'});await server.listen();
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
try{for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.setDefaultTimeout(15000);
 await page.route('**/api/**',route=>route.fulfill({json:route.request().url().includes('/admin/quote-terms')?{terms:{validDays:7,paymentOptions:[],paymentInstructions:''}}:{items:[],messages:[],meetings:[],slots:[],catalog:[],equipment:[]}}));
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/admin-quote.html`,{waitUntil:'domcontentloaded'});if(width<1000)await page.getByRole('tab',{name:'Booking status',exact:true}).click();const pipeline=page.locator('.booking-status-band');await pipeline.getByRole('button',{name:'Prepare quote',exact:true}).click();
 assert.ok(await page.locator('.bqe-required').count()>=7);assert.equal(await page.locator('.bqe-note textarea').getAttribute('required'),null);
 const send=page.locator('.booking-quote-heading').getByRole('button',{name:'Send quote',exact:true});await send.waitFor();
 assert.equal(await pipeline.locator('button').filter({hasText:/^Prepare quote$/}).count(),1);assert.equal(await pipeline.locator('button').filter({hasText:/Send.*quote/}).count(),0);assert.equal(await page.evaluate(()=>window.quoteTest.published.length),0);
 assert.equal(await page.getByRole('spinbutton',{name:'Deposit (CAD)',exact:true}).inputValue(),'');
 await page.locator('.bqe-rate input').first().fill('1000');await send.click();assert.equal(await page.evaluate(()=>window.quoteTest.published.length),0);
 await page.getByRole('spinbutton',{name:'Deposit (CAD)',exact:true}).fill('100');
 await page.locator('.bqe-payment-note textarea').fill('Send payment by bank transfer.');await page.locator('.bqe-payment-options').getByRole('checkbox',{name:'Bank transfer',exact:true}).check();await page.evaluate(()=>window.quoteTest.fail=true);await send.click();await page.locator('#admin-booking-quote-panel').getByText('Send failed',{exact:true}).waitFor();assert.equal(await page.locator('#admin-booking-quote-panel').isVisible(),true);await page.evaluate(()=>window.quoteTest.fail=false);await send.click();
 await page.waitForFunction(()=>window.quoteTest.published.length===1);assert.deepEqual(errors,[]);
 if(width<1000)assert.equal(await page.getByRole('tab',{name:'Booking status',exact:true}).getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#admin-booking-quote-panel').isVisible(),false);await pipeline.getByText('Booking quote sent',{exact:true}).waitFor();await pipeline.getByRole('button',{name:'Edit quote',exact:true}).waitFor();assert.equal(await pipeline.getByRole('button',{name:'Prepare quote',exact:true}).count(),0);
 await pipeline.getByRole('button',{name:'Edit quote',exact:true}).click();await page.locator('.booking-quote-heading').getByRole('button',{name:'Update quote',exact:true}).waitFor();assert.equal(await page.locator('.booking-quote-heading').getByRole('button',{name:'Send quote',exact:true}).count(),0);
 await mkdir('artifacts/booking-quote-actions',{recursive:true});await page.screenshot({path:`artifacts/booking-quote-actions/admin-${width}.png`});console.log(`PASS ${width}px: Prepare quote only navigates; Send quote is in the Quote heading and publishes once`);await page.close();
}}finally{await browser.close();await server.close();}
