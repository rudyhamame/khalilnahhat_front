import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const require=createRequire(import.meta.url),{paymentReceiptHtml}=require('../../khalil-back/src/payment-receipt.js');
const server=await createServer({server:{host:'127.0.0.1',port:5198,strictPort:false,hmr:false,open:false},logLevel:'error'});
await server.listen();let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined),headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:375,height:667},hasTouch:true});
 await context.addInitScript(()=>{window.print=()=>{};});
 const page=await context.newPage();let latest,reads=0;
 await page.route('**/api/**',route=>{if(route.request().url().includes('/service-requests/mine')){reads++;return route.fulfill({json:{items:[latest]}});}return route.fulfill({json:{items:[],messages:[],meetings:[],slots:[]}});});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`);
 await page.locator('.client-booking-requests').waitFor();
 latest=await page.evaluate(()=>{
  const row=window.bookingFixture.next,deposit={id:'receipt-deposit',kind:'deposit',method:'etransfer',reference:'TRANSFER-DEPOSIT',amountCents:30000,paidAt:'2026-11-30T12:00:00Z'},final={id:'receipt-final',kind:'balance',method:'bank_transfer',reference:'TRANSFER-FINAL',amountCents:133850,paidAt:'2026-11-30T13:00:00Z'};
  // The screen deliberately has an old deposit-only snapshot; the export must read the newer API ledger.
  window.bookingFixture.setRequest({...row,status:'confirmed',payments:[deposit],depositPaidCents:30000,balance:1338.5});
  return {...row,status:'confirmed',payments:[deposit,final],depositPaidCents:163850,balance:1338.5,journey:{isBooked:true,showsPrices:true,clientStatus:'paid_in_full'}};
 });
 const opened=context.waitForEvent('page');await page.getByRole('button',{name:'Download as PDF',exact:true}).click();const popup=await opened;
 await popup.locator('.totals .balance').waitFor();assert.equal(reads,1);assert.match(await popup.locator('.totals .balance').textContent(),/\$0\.00/);assert.match(await popup.locator('body').textContent(),/paid in full/i);assert.match(await popup.locator('body').textContent(),/TRANSFER-FINAL/);
 await mkdir('output/pdf',{recursive:true});await popup.emulateMedia({media:'print'});await popup.pdf({path:'output/pdf/booking-paid-in-full.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});
 const receipt=await context.newPage();await receipt.setContent(paymentReceiptHtml(latest,latest.payments.at(-1)));
 assert.match(await receipt.locator('body').textContent(),/receipt-final/);assert.match(await receipt.locator('body').textContent(),/Remaining balance\$0\.00/);
 await receipt.emulateMedia({media:'print'});await receipt.pdf({path:'output/pdf/payment-receipt.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});
 console.log('PASS: stale dashboard export fetches the latest payment, full-payment PDF and detailed receipt both show zero outstanding.');
}finally{await browser?.close();await server.close();}
