import assert from 'node:assert/strict';import {createServer} from 'vite';import {chromium} from '@playwright/test';
const catalog=[{id:'dj',kind:'service',name:'DJ service',isActive:true},{id:'event-coordination',kind:'service',serviceType:'offering',name:'Event Coordination',bookingSection:4,isActive:true},{id:'new-service',kind:'service',serviceType:'offering',name:'New service',bookingSection:5,isActive:true}];
const server=await createServer({server:{host:'127.0.0.1',port:5217,strictPort:false,hmr:false},logLevel:'error'});await server.listen();const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
try{const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;
 if(path.endsWith('/tree'))return route.fulfill({json:{catalog,equipment:[],steps:{dj:true,custom:true}}});
 if(path.endsWith('/admin/pricing'))return route.fulfill({json:{offerings:catalog.map(row=>({id:'svc-'+row.id,name:row.name,type:'service',category:'service',components:[],isActive:true})),policies:[],issues:[]}});
 if(path.includes('/admin/pricing/suggest/'))return route.fulfill({json:{suggestions:[{serviceId:'svc-dj',unitPrice:1000},{serviceId:'svc-event-coordination',unitPrice:200},{serviceId:'svc-new-service',unitPrice:300}],warnings:[]}});
 return route.fulfill({json:{items:[],catalog:[],equipment:[],slots:[],paymentOptions:['etransfer'],etransferEmail:'test@example.test',validDays:7}});
 });
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/booking/catalog-services.html`);
 await page.getByRole('button',{name:'Add price',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor({state:'visible'});await dialog.locator('select').first().selectOption('service');
 const options=await dialog.locator('select').nth(1).locator('option').allTextContents();for(const name of ['Event Coordination','New service'])assert.ok(options.includes(name));
 console.log('PASS pricing picker includes both custom services');await dialog.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('button',{name:'admin workspace',exact:true}).click();await page.getByRole('tab',{name:'Quote',exact:true}).click();
 for(const name of ['Event Coordination','New service'])await page.getByRole('spinbutton',{name:'Unit price · '+name+' · CAD',exact:true}).waitFor();
 console.log('PASS new services available in pricing and admin quote');await page.getByRole('button',{name:'Load rates',exact:true}).click();assert.equal(Number(await page.getByRole('spinbutton',{name:'Unit price · Event Coordination · CAD',exact:true}).inputValue()),200);assert.equal(Number(await page.getByRole('spinbutton',{name:'Unit price · New service · CAD',exact:true}).inputValue()),300);
 await page.getByRole('button',{name:'Update quote',exact:true}).click();await page.waitForFunction(()=>window.catalogFixture.request.quoteRevision===2);
 await page.getByRole('button',{name:'client workspace',exact:true}).click();await page.locator('.bsp-client-actions').getByRole('button',{name:'View quote',exact:true}).click();
 for(const [name,code]of [['Event Coordination','03.04.01'],['New service','03.05.01']]){const row=page.locator('#client-booking-quote-panel tbody tr').filter({hasText:name});assert.equal(await row.count(),1);assert.ok((await row.innerText()).includes(code));}
 console.log('PASS catalogue services: pricing picker, missing-line recovery, Load rates and numbered client quote lines');await page.close();
}finally{await browser.close();await server.close();}
