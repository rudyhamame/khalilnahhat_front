import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:false,hmr:false,open:false},logLevel:'error'});
await server.listen();
const url=`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
await mkdir('artifacts/booking-responsive',{recursive:true});
try{
 for(const [width,height,touch] of [[320,568,true],[375,667,true],[390,844,true],[768,1024,true],[1024,1366,true],[900,1200,false],[1366,768,true],[1440,900,false]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error('BROWSER',error.stack);});
  // This fixture tests real components, with no live customer/account/API data.
  await page.route('**/api/**',route=>route.fulfill({json:{items:[],messages:[],meetings:[],slots:[]}}));
  await page.goto(url);
  await page.locator('.client-booking-requests').waitFor();
  const columns=page.getByRole('tablist',{name:'Booking columns'}),portrait=height>width||touch&&width<=1366;
  const contained=async locator=>{const box=await locator.boundingBox();assert.ok(box&&box.width>0&&box.height>0,'visible element');if(box.y+box.height>height+1){await page.screenshot({path:'artifacts/booking-responsive/failure.png'});console.error(await page.evaluate(()=>[...document.querySelectorAll('.client-workspace,.aw-main,.aw-client-scroll,.client-booking-requests,.aw-col-tabs,.booking-page-heading,.admin-booking-layout,.admin-booking-detail-column,.admin-booking-detail-body,[id^=client-booking-][role=tabpanel],.aw-workspace-footer')].map(el=>({name:el.id||el.className,rect:el.getBoundingClientRect().toJSON(),height:getComputedStyle(el).height,flex:getComputedStyle(el).flex,overflow:getComputedStyle(el).overflow,minHeight:getComputedStyle(el).minHeight}))))}assert.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,`clipped at ${width}×${height}: ${JSON.stringify(box)}`);};
  if(portrait){
   await contained(columns);for(const button of await columns.getByRole('tab').all())await contained(button);
   await columns.getByRole('tab',{name:'Booking details',exact:true}).click();
  }
  const tabs=page.locator('.booking-page-heading>.booking-page-tabs');
  for(const [label,id] of [['Booking fields','details'],['Quote','quote'],['Deposit','deposit'],['Shared files','files'],['Quote','quote'],['Booking fields','details']]){
   await tabs.getByRole('tab',{name:label,exact:true}).click();
   await contained(tabs);await contained(page.locator(`#client-booking-${id}-panel`));
   for(const button of await tabs.getByRole('tab').all())await contained(button);
   assert.equal(await page.locator('.admin-booking-detail-body').getAttribute('data-view'),id);
   if(portrait)await contained(columns);
  }
  await tabs.getByRole('tab',{name:'Quote',exact:true}).click();
  for(const label of ['Total','Terms','Services & pricing']){
   await page.locator('.bqe-tabs').getByRole('tab',{name:label,exact:true}).click();await contained(page.locator('.bqe-tabs'));
  }
  await page.screenshot({path:`artifacts/booking-responsive/${width}x${height}.png`});
  if(portrait){
   await columns.getByRole('tab',{name:'Meet Echo',exact:true}).click();
   await contained(page.locator('.meeting-room-chat'));await contained(columns);
   const toggle=page.getByRole('button',{name:/^(Show|Hide) call window$/});
   if(await toggle.count()){await toggle.click();await contained(page.locator('.meeting-room-chat'));await toggle.click();}
   await columns.getByRole('tab',{name:'Booking status',exact:true}).click();await contained(page.locator('.admin-booking-summary-aside'));await contained(columns);
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  assert.equal(overflow,false,'page has horizontal overflow');assert.deepEqual(errors,[]);
  console.log(`PASS ${width}×${height} ${touch?'touch':'mouse'}: all booking tabs, quote tabs, status and chat`);
  await context.close();
 }
}finally{await browser.close();await server.close();}
