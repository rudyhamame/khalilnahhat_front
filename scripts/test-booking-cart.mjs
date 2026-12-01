import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5196,strictPort:false,hmr:false,open:false},logLevel:'error'});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined),args:['--no-sandbox']});
 for(const [width,height] of [[1440,1000],[390,844]]){
  const page=await browser.newPage({viewport:{width,height}}),aiRequests=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/**',route=>{
   const path=new URL(route.request().url()).pathname;
   if(/ai-booking\/(?:chat|status|conversation)/.test(path))aiRequests.push(path);
   if(path.endsWith('/tree'))return route.fulfill({json:{catalog:[{id:'dj',kind:'service',name:'DJ service',isActive:true}],equipment:[],steps:{dj:true,mc:false,rental:false}}});
   return route.fulfill({json:{configured:false,items:[],year:2099,availability:{status:'ready',data:[]},catalog:[],equipment:[]}});
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/cart.html`,{waitUntil:'domcontentloaded'});
  const review=page.locator('.ea-card--review');await review.waitFor();
  assert.equal(await page.locator('.ea-card--chat,.ai-booking-panel').count(),0);
  assert.equal(await page.getByRole('tab',{name:'Conversation',exact:true}).count(),0);
  const confirm=review.locator('[data-field="event.guestCount"]').getByRole('button',{name:'Confirm Guests',exact:true});await confirm.click();
  assert.equal(await review.locator('[data-field="event.guestCount"]').getAttribute('data-review'),'confirmed');
  if(width<1000)await page.getByRole('tab',{name:'Concept map',exact:true}).click();
  await page.locator('.echo-map-concept').filter({hasText:'Echo Services'}).click();
  if(width<1000)assert.equal(await page.getByRole('tab',{name:'Booking review',exact:true}).getAttribute('aria-selected'),'true');
  // All valid entries can be confirmed and submitted with the AI service unavailable.
  for(let i=0;i<100;i++){
   const next=review.getByRole('button',{name:/^Confirm /}).first();if(!await next.count())break;await next.click();
  }
  assert.equal(await review.locator('.ea-primary').isEnabled(),true,await review.locator('.ea-actions').innerText());
  assert.deepEqual(aiRequests,[]);assert.deepEqual(errors,[]);
  await mkdir('artifacts/booking-cart',{recursive:true});await page.screenshot({path:`artifacts/booking-cart/${width}x${height}.png`});
  await review.locator('.ea-primary').click();await page.waitForURL('**/login?booking=1');assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('echo-booking-submit-intent:v1')||'null')?.email),'alex@example.test');
  console.log(`PASS ${width}×${height}: no conversation or AI requests; review, map navigation and account/submission handoff work`);await page.close();
 }
}finally{await browser?.close();await server.close();}
