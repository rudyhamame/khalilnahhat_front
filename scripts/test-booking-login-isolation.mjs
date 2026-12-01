import {createServer} from 'vite';import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5196,strictPort:false,hmr:false},logLevel:'error'});await server.listen();const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
try{for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:1000}}),submissions=[];
 await page.addInitScript(()=>localStorage.setItem('khalil-auth-return','/echo-ai?send=1'));
 await page.route('**/api/**',route=>{if(route.request().method()==='POST'&&route.request().url().endsWith('/service-requests'))submissions.push(route.request().url());return route.fulfill({json:{items:[],catalog:[],equipment:[],messages:[],slots:[]}});});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/cart.html?signedIn=1&send=1`);
 await page.locator('.ea-card--review').waitFor();await page.waitForFunction(()=>!new URLSearchParams(location.search).has('send'));
 assert.equal(await page.locator('.booking-details-dialog').count(),0);assert.equal(await page.getByText('We could not send it yet',{exact:true}).count(),0);assert.deepEqual(submissions,[]);
 console.log(`PASS ${width}px: stale login return and send URL open no submission dialog and send no booking`);await page.close();
}}finally{await browser.close();await server.close();}
