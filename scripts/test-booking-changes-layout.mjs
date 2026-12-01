import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=await createServer({server:{host:'127.0.0.1',port:5203,strictPort:false,hmr:false},logLevel:'error'});await server.listen();
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
try{for(const width of [375,427,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});await page.route('**/api/**',route=>route.fulfill({json:{items:[],messages:[],meetings:[],slots:[]}}));
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`);
 await page.evaluate(()=>{const row=window.bookingFixture.latest(),file={name:'Event schedule.pdf',url:'https://media.example/khalil-media/private/'+('a'.repeat(64))+'.pdf'};window.bookingFixture.setRequest({...row,status:'pending',quotedAt:null,acceptedAt:null,modifications:[{at:'2026-11-30T22:00:00Z',changes:[{path:'music.djRequested',from:true,to:false},{path:'references.files',from:[file],to:[{...file,comment:'Updated arrival times and the final event schedule.'}]},{path:'references.photos',from:[],to:[{name:'Venue inspiration.png',url:'https://media.example/khalil-media/private/long.png',comment:'Warm lighting around the stage.'}]},{path:'services',from:['dj','mc','rental'],to:['rental']}]}]});});
 await page.getByRole('button',{name:'View changes (4)',exact:true}).click();const changes=page.getByRole('list',{name:'Booking changes',exact:true});await changes.waitFor();
 assert.equal(await changes.getByText('Before',{exact:true}).count(),4);assert.equal(await changes.getByText('After',{exact:true}).count(),4);assert.equal(await changes.getByText('Event schedule.pdf',{exact:true}).count(),2);assert.ok((await changes.innerText()).includes('Updated arrival times'));assert.ok(!(await changes.innerText()).includes('https://'));
 const bounds=await changes.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width);assert.ok(await changes.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await mkdir('artifacts/booking-changes',{recursive:true});await page.screenshot({path:`artifacts/booking-changes/${width}.png`});await page.getByRole('button',{name:'Hide changes',exact:true}).click();assert.equal(await changes.count(),0);console.log(`PASS ${width}px change history: readable before/after cards, file names/comments, no URLs or overflow`);await page.close();
}}finally{await browser.close();await server.close();}
