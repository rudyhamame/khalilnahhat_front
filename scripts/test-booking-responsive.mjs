import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:false,hmr:false,open:false},logLevel:'error'});
await server.listen();
const url=`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined),headless:true,args:['--no-sandbox']});
await mkdir('artifacts/booking-responsive',{recursive:true});
try{
 for(const [width,height,touch] of [[320,568,true],[375,667,true],[390,844,true],[768,1024,true],[1024,1366,true],[900,1200,false],[1366,768,true],[1440,900,false]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error('BROWSER',error.stack);});
  // This fixture tests real components, with no live customer/account/API data.
  await page.route('**/api/**',async route=>{if(route.request().url().includes('/service-requests/mine'))return route.fulfill({json:{items:await page.evaluate(()=>window.bookingFixture?[window.bookingFixture.latest()]:[])}});return route.fulfill({json:{items:[],messages:[],meetings:[],slots:[]}});});
  await page.goto(url);
  await page.locator('.client-booking-requests').waitFor();
  const columns=page.getByRole('tablist',{name:'Booking columns'}),portrait=height>width||touch&&width<=1366;
  const contained=async locator=>{const box=await locator.boundingBox();assert.ok(box&&box.width>0&&box.height>0,'visible element');assert.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,`clipped at ${width}×${height}: ${JSON.stringify(box)}`);};
  if(portrait){
   await contained(columns);for(const button of await columns.getByRole('tab').all())await contained(button);
   await columns.getByRole('tab',{name:'Booking details',exact:true}).click();
  }
  if(portrait){const selected=columns.getByRole('tab',{selected:true});await selected.press('ArrowRight');assert.equal(await columns.getByRole('tab',{selected:true}).textContent(),'Meet Echo');await columns.getByRole('tab',{selected:true}).press('ArrowLeft');}
  const tabs=page.locator('.booking-page-heading>.booking-page-tabs');
  for(const [label,id] of [['Booking fields','details'],['Quote','quote'],['Payments','deposit'],['Shared files','files'],['Quote','quote'],['Booking fields','details']]){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   await contained(tabs);await contained(page.locator(`#client-booking-${id}-panel`));
   for(const button of await tabs.getByRole('tab').all())await contained(button);
   assert.equal(await page.locator('.admin-booking-detail-body').getAttribute('data-view'),id);
   if(portrait)await contained(columns);
  }
  await tabs.getByRole('tab',{name:'Booking fields',exact:true}).press('ArrowRight');assert.equal(await page.locator('.admin-booking-detail-body').getAttribute('data-view'),'quote');
  for(const label of ['Total','Terms','Services & pricing']){
   await page.locator('.bqe-tabs').getByRole('tab',{name:label,exact:true}).click();await contained(page.locator('.bqe-tabs'));
  }
  const editor=page.locator('#client-booking-quote-panel .bqe-editor');
  const rowLayout=await page.locator('.bqe-table tbody tr').evaluateAll(rows=>rows.map(row=>({padding:parseFloat(getComputedStyle(row).paddingInlineStart),width:row.getBoundingClientRect().width,cells:[...row.querySelectorAll('td')].map(cell=>cell.getBoundingClientRect().width)})));
  assert.equal(rowLayout.length,4);for(const row of rowLayout){if(await editor.evaluate(el=>el.clientWidth)<=540){assert.ok(row.padding>=12,'portrait row padding');assert.ok(row.cells.every(w=>w>=70),'numeric columns stay readable');}}
  await editor.evaluate(el=>{el.scrollTop=el.scrollHeight;});await contained(tabs);if(portrait)await contained(columns);
  await page.screenshot({path:`artifacts/booking-responsive/${width}x${height}-bottom.png`});
  await editor.evaluate(el=>{el.scrollTop=0;});
  await page.screenshot({path:`artifacts/booking-responsive/${width}x${height}.png`});
  await tabs.getByRole('tab',{name:'Payments',exact:true}).click();
  await page.locator('#client-booking-deposit-panel').getByRole('button',{name:'I sent the deposit',exact:true}).click();
  assert.ok(await page.evaluate(()=>window.bookingFixture.actions.includes('deposit-sent')));
  assert.equal(await page.getByRole('button',{name:'I sent the deposit',exact:true}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Withdraw booking',exact:true}).count(),0);
  if(portrait)assert.equal(await columns.getByRole('tab',{name:'Booking status',exact:true}).getAttribute('aria-selected'),'true');
  if(portrait)await columns.getByRole('tab',{name:'Booking details',exact:true}).click();
  await tabs.getByRole('tab',{name:'Payments',exact:true}).click();
  await page.screenshot({path:`artifacts/booking-responsive/${width}x${height}-payments.png`});
  await page.locator('#client-booking-deposit-panel').evaluate(el=>{el.scrollTop=el.scrollHeight;});
  await contained(page.locator('.booking-payment-history'));await contained(tabs);if(portrait)await contained(columns);
  await page.evaluate(()=>{const row=window.bookingFixture.next;window.bookingFixture.setRequest({...row,status:'confirmed',expiresAt:'2000-01-01',balance:1338.5,payments:[{id:'receipt-deposit',kind:'deposit',amountCents:30000,method:'etransfer',reference:'TRANSFER-DEPOSIT',paidAt:'2026-11-30T12:00:00Z'},{id:'receipt-final',kind:'balance',amountCents:133850,method:'bank_transfer',reference:'TRANSFER-FINAL',paidAt:'2026-11-30T13:00:00Z'}]});});
  await page.getByText('Paid in full. No further payment is due.',{exact:true}).waitFor();
  assert.ok(await page.locator('.booking-payment-history').textContent().then(text=>text.includes('TRANSFER-FINAL')&&text.includes('receipt-final')));
  await tabs.getByRole('tab',{name:'Quote',exact:true}).click();await page.locator('.bqe-tabs').getByRole('tab',{name:'Total',exact:true}).click();
  const balanceRow=page.locator('.bqe-balance>div').filter({has:page.getByText('Remaining balance',{exact:true})});
  assert.match(await balanceRow.textContent(),/\$0\.00/);assert.match(await page.locator('.bqe-summary').textContent(),/Paid in full/);
  await page.locator('.bqe-tabs').getByRole('tab',{name:'Terms',exact:true}).click();assert.equal(await page.locator('.bqe-expiry').count(),0);
  await page.screenshot({path:`artifacts/booking-responsive/${width}x${height}-paid-full.png`});
  if(portrait){
   await columns.getByRole('tab',{name:'Meet Echo',exact:true}).click();
   await contained(page.locator('.meeting-room-chat'));await contained(columns);
   const toggle=page.getByRole('button',{name:/^(Open|Close) call window$/});
   assert.equal(await toggle.count(),1);await toggle.click();await contained(page.locator('.meeting-room-chat'));assert.equal(await toggle.getAttribute('aria-expanded'),'false');await toggle.click();
   await columns.getByRole('tab',{name:'Booking status',exact:true}).click();await contained(page.locator('.admin-booking-summary-aside'));await contained(columns);
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  assert.equal(overflow,false,'page has horizontal overflow');assert.deepEqual(errors,[]);
  console.log(`PASS ${width}×${height} ${touch?'touch':'mouse'}: all booking tabs, quote tabs, status and chat`);
  await context.close();
 }
}finally{await browser.close();await server.close();}
