import {createServer} from 'vite';import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5197,strictPort:false,hmr:false},logLevel:'error'});await server.listen();const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
try{for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:1000}});await page.route('**/api/**',route=>route.fulfill({json:{items:[],messages:[],meetings:[],slots:[]}}));await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/dashboard.html`);
 await page.waitForFunction(()=>Boolean(window.bookingFixture));await page.evaluate(()=>window.bookingFixture.setRequest({...window.bookingFixture.next,status:'quoted',acceptedAt:null}));
 if(width<1000)await page.getByRole('tab',{name:'Booking details',exact:true}).click();
 await page.getByRole('tab',{name:'Quote',exact:true}).click();
 const accept=page.locator('#client-booking-quote-panel').getByRole('button',{name:'ACCEPT QUOTE',exact:true});await accept.waitFor();
 await page.evaluate(()=>window.bookingFixture.fail=true);await accept.click();await page.getByRole('alert').filter({hasText:'Action failed'}).waitFor();assert.equal(await page.locator('#client-booking-quote-panel').isVisible(),true);
 await page.evaluate(()=>window.bookingFixture.fail=false);await accept.click();
 await page.locator('.booking-status-band').getByText('You accepted the booking quote',{exact:true}).waitFor();assert.equal(await page.locator('#client-booking-quote-panel').isVisible(),false);
 if(width<1000)assert.equal(await page.getByRole('tab',{name:'Booking status',exact:true}).getAttribute('aria-selected'),'true');
 console.log(`PASS client ${width}px: failed action stays open; successful acceptance renders Booking status`);await page.close();
}}finally{await browser.close();await server.close();}
