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
  await page.route('**/api/**',route=>route.fulfill({json:{items:[],messages:[],meetings:[],slots:[],meeting:{},signals:[],moments:['Entrance','First dance']}}));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`);
  if(height>width)await page.getByRole('tab',{name:'Booking details',exact:true}).click();
  await page.getByRole('tab',{name:'Echo Services',exact:true}).click();
  await page.getByRole('button',{name:'Edit Songs for event moments',exact:true}).click();
  const dialog=page.getByRole('dialog');
  const reopenDetails=async()=>{if(height>width)await page.getByRole('tab',{name:'Booking details',exact:true}).click();await page.getByRole('tab',{name:'Echo Services',exact:true}).click();};
  for(const [moment,song,artist] of [['Entrance','Entrance song','Artist One'],['First dance','Dance song','Artist Two']]){
   await dialog.getByRole('button',{name:'Add moment',exact:true}).click();
   const card=dialog.locator('.djf-moment').last();await card.getByRole('combobox',{name:'Moment',exact:true}).selectOption('__other');await card.getByRole('textbox',{name:'Your own moment',exact:true}).fill(moment);
   await card.getByRole('button',{name:'Add manually',exact:true}).click();await card.getByRole('textbox',{name:'Song name',exact:true}).fill(song);await card.getByRole('textbox',{name:'Artist',exact:true}).fill(artist);await card.getByRole('button',{name:'Add song',exact:true}).click();
  }
  await dialog.getByRole('button',{name:'Apply change',exact:true}).click();
  await page.getByRole('button',{name:/^Update booking/}).click();
  await page.waitForFunction(()=>window.bookingFixture.actions.includes('order-edit'));await reopenDetails();
  const saved=await page.evaluate(()=>window.bookingFixture.latest().order.music.suggestedSongs);
  assert.deepEqual(saved.map(({phase,song,artist})=>({phase,song,artist})),[{phase:'Entrance',song:'Entrance song',artist:'Artist One'},{phase:'First dance',song:'Dance song',artist:'Artist Two'}]);
  await page.getByRole('button',{name:'Edit Songs for event moments',exact:true}).click();assert.equal(await dialog.locator('.djf-moment').count(),2);await mkdir('artifacts/booking-moments',{recursive:true});await page.screenshot({path:`artifacts/booking-moments/${width}x${height}.png`});
  const checkRemove=async button=>{const svg=await button.locator('svg').boundingBox(),box=await button.boundingBox();assert.ok(svg&&svg.width>=12&&svg.height>=12,'remove icon must be visible');assert.ok(box&&box.width>=28&&box.height>=28,'remove click target');assert.equal(await button.evaluate(el=>parseFloat(getComputedStyle(el).paddingInlineStart)),0);};
  const first=dialog.locator('.djf-moment').first();if(width<600)assert.ok((await first.getByRole('combobox',{name:'Moment',exact:true}).boundingBox()).width>170,'moment choices have room for their full text');await first.getByRole('button',{name:'Another song · manual',exact:true}).click();const extra=first.locator('.djf-moment-song').last();await extra.getByRole('textbox',{name:'Song name',exact:true}).fill('Extra song');await extra.getByRole('textbox',{name:'Artist',exact:true}).fill('Extra artist');await extra.getByRole('button',{name:'Add song',exact:true}).click();
  const removeSong=first.getByRole('button',{name:'Remove song',exact:true}).last();await checkRemove(removeSong);await removeSong.click();assert.equal(await first.locator('.djf-moment-song').count(),1);
  const removeMoment=dialog.locator('.djf-moment').last().getByRole('button',{name:'Remove moment',exact:true});await checkRemove(removeMoment);await removeMoment.click();assert.equal(await dialog.locator('.djf-moment').count(),1);
  await dialog.getByRole('button',{name:'Apply change',exact:true}).click();await page.getByRole('button',{name:/^Update booking/}).click();await reopenDetails();
  await page.evaluate(()=>{const row=window.bookingFixture.latest();window.bookingFixture.setRequest({...row,order:{...row.order,music:{...row.order.music,languagePairs:[{language:'English',dialect:''}],favouriteArtists:['Fairuz','Nancy Ajram','Elissa'],favouriteSongs:[{song:'Favourite One',artist:'Artist A'},{song:'Favourite Two',artist:'Artist B'}],suggestedSongs:[{phase:'Entrance',song:'A very long bilingual song title — أغنية طويلة '.repeat(4),artist:'Artist with a long name',link:'https://www.youtube.com/watch?v=test'}]}}});});
  for(const [edit,remove,field] of [[null,'Remove English','languagePairs'],['Edit Favourite artists','Remove Nancy Ajram','favouriteArtists'],['Edit Favourite songs','Remove Favourite One','favouriteSongs']]){
   if(edit)await page.getByRole('button',{name:edit,exact:true}).click();else await page.locator('[data-field="music.languagePairs"] .ea-atom-controls button').click();const button=dialog.getByRole('button',{name:remove,exact:true});await checkRemove(button);if(field==='favouriteArtists')await page.screenshot({path:`artifacts/booking-moments/${width}x${height}-remove-controls.png`});await button.click();await dialog.getByRole('button',{name:'Apply change',exact:true}).click();await page.getByRole('button',{name:/^Update booking/}).click();await reopenDetails();
   const values=await page.evaluate(key=>window.bookingFixture.latest().order.music[key],field);assert.equal(values.length,field==='favouriteArtists'?2:field==='languagePairs'?0:1);
  }
  const tables=await page.locator('.bdr-section:not([hidden]) .mini-table').evaluateAll(tables=>tables.map(table=>({scroll:table.scrollWidth,width:table.clientWidth,right:table.getBoundingClientRect().right,parent:table.parentElement.getBoundingClientRect().right})));
  assert.ok(tables.length>=2);for(const table of tables){assert.ok(table.scroll<=table.width+1,'table content stays inside');assert.ok(table.right<=table.parent+1,'table stays within card');}
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:`artifacts/booking-moments/${width}x${height}-tables.png`});
  await page.evaluate(()=>{const row=window.bookingFixture.latest();window.bookingFixture.setRequest({...row,order:{...row.order,references:{...row.order.references,images:['https://example.test/one','https://example.test/two']}}});});
  await page.getByRole('tab',{name:'Additional info',exact:true}).click();await page.locator('[data-field="references.images"] .ea-atom-controls button').click();const deleteLink=dialog.getByRole('button',{name:'Delete',exact:true}).first();await checkRemove(deleteLink);await deleteLink.click();await dialog.getByRole('button',{name:'Apply change',exact:true}).click();await page.getByRole('button',{name:/^Update booking/}).click();assert.equal(await page.evaluate(()=>window.bookingFixture.latest().order.references.images.length),1);
  console.log(`PASS ${width}×${height}: adding/saving moments, remove song/moment/artist/favourite, visible icons and long tables without overflow`);await page.close();
 }
}finally{await browser?.close();await server.close();}
