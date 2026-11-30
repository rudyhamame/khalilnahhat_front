import {createServer} from 'vite';import {chromium} from '@playwright/test';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const server=await createServer({server:{host:'127.0.0.1',port:5198,strictPort:false,hmr:false},logLevel:'error'});await server.listen();const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});let held,calls=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',route=>{if(route.request().url().endsWith('/voucher')){held=route;calls++;return;}return route.fulfill({json:route.request().url().includes('/admin/quote-terms')?{terms:{validDays:7,paymentOptions:[]}}:{items:[],messages:[],meetings:[],slots:[],catalog:[],equipment:[]}});});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/admin-quote.html?voucher=1`,{waitUntil:'domcontentloaded'});
 await page.locator('.booking-status-band').getByRole('button',{name:'Prepare quote',exact:true}).click();
 const send=page.locator('.booking-quote-heading').getByRole('button',{name:'Send quote',exact:true});assert.equal(await send.isDisabled(),true);
 const price=page.locator('.bqe-rate input').first();await price.fill('1000');assert.ok(held);await held.fulfill({json:{voucher:{code:'SAVE10',kind:'percent',percent:10}}});
 const discount=page.getByRole('spinbutton',{name:'Discount (%)',exact:true});await discount.waitFor();await page.waitForFunction(()=>document.querySelector('[aria-label="Discount (%)"]')?.value==='10');
 assert.equal(await price.inputValue(),'1000');assert.equal(await send.isEnabled(),true);assert.equal(calls,1);await send.click();await page.waitForFunction(()=>window.quoteTest.published.length===1);
 const payload=await page.evaluate(()=>window.quoteTest.published[0].body);assert.equal(payload.discountType,'percent');assert.equal(payload.discountValue,10);assert.deepEqual(errors,[]);
 await mkdir('artifacts/booking-voucher',{recursive:true});await page.screenshot({path:'artifacts/booking-voucher/restored.png'});console.log('PASS: modified booking loads its validated voucher, preserves typed rates and sends the restored discount');
 await page.close();
 const rejected=await browser.newPage({viewport:{width:1440,height:1000}});
 await rejected.route('**/api/**',route=>{if(route.request().url().endsWith('/voucher'))return route.fulfill({status:400,json:{message:'You have already used this voucher.'}});return route.fulfill({json:route.request().url().includes('/admin/quote-terms')?{terms:{validDays:7,paymentOptions:[]}}:{items:[],messages:[],meetings:[],slots:[],catalog:[],equipment:[]}});});
 await rejected.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/admin-quote.html?voucher=1`,{waitUntil:'domcontentloaded'});
 await rejected.locator('.booking-status-band').getByRole('button',{name:'Prepare quote',exact:true}).click();
 await rejected.locator('.bqe-discount').getByRole('alert').filter({hasText:'You have already used this voucher.'}).waitFor();
 assert.equal(await rejected.locator('.bqe-discount .bqe-voucher-code').innerText(),'SAVE10');
 await rejected.screenshot({path:'artifacts/booking-voucher/rejected.png'});
 assert.equal(await rejected.getByRole('spinbutton',{name:'Discount (CAD)',exact:true}).inputValue(),'0');
 assert.equal(await rejected.locator('.booking-quote-heading').getByRole('button',{name:'Send quote',exact:true}).isEnabled(),true);
 console.log('PASS: an ineligible voucher shows its rejection reason and never creates a discount');
}finally{await browser.close();await server.close();}
