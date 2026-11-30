import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5197,strictPort:false,hmr:false,open:false},logLevel:'error'});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined),args:['--no-sandbox']});
 for(const [width,height] of [[375,667],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.route('**/api/**',route=>route.fulfill({json:{items:[],messages:[],meetings:[],slots:[],moments:['Entrance','First dance']}}));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`);
  if(height>width)await page.getByRole('tab',{name:'Booking details',exact:true}).click();
  await page.getByRole('tab',{name:'Echo Services',exact:true}).click();
  await page.getByRole('button',{name:'Edit Songs for event moments',exact:true}).click();
  const dialog=page.getByRole('dialog');
  for(const [moment,song,artist] of [['Entrance','Entrance song','Artist One'],['First dance','Dance song','Artist Two']]){
   await dialog.getByRole('button',{name:'Add moment',exact:true}).click();
   const card=dialog.locator('.djf-moment').last();await card.getByRole('combobox',{name:'Moment',exact:true}).selectOption('__other');await card.getByRole('textbox',{name:'Your own moment',exact:true}).fill(moment);
   await card.getByRole('button',{name:'Add manually',exact:true}).click();await card.getByRole('textbox',{name:'Song name',exact:true}).fill(song);await card.getByRole('textbox',{name:'Artist',exact:true}).fill(artist);await card.getByRole('button',{name:'Add song',exact:true}).click();
  }
  await dialog.getByRole('button',{name:'Apply change',exact:true}).click();
  await page.getByRole('button',{name:/^Update booking/}).click();
  await page.waitForFunction(()=>window.bookingFixture.actions.includes('order-edit'));
  const saved=await page.evaluate(()=>window.bookingFixture.latest().order.music.suggestedSongs);
  assert.deepEqual(saved.map(({phase,song,artist})=>({phase,song,artist})),[{phase:'Entrance',song:'Entrance song',artist:'Artist One'},{phase:'First dance',song:'Dance song',artist:'Artist Two'}]);
  await page.getByRole('button',{name:'Edit Songs for event moments',exact:true}).click();assert.equal(await dialog.locator('.djf-moment').count(),2);await mkdir('artifacts/booking-moments',{recursive:true});await page.screenshot({path:`artifacts/booking-moments/${width}x${height}.png`});
  console.log(`PASS ${width}×${height}: client adds two moments, stages and submits them, then reopens saved songs`);await page.close();
 }
}finally{await browser?.close();await server.close();}
