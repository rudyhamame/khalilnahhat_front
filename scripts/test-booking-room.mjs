import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5211,strictPort:false,hmr:false},logLevel:'error'});await server.listen();
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--enable-unsafe-swiftshader']});
const base=`http://127.0.0.1:${server.httpServer.address().port}`,saved=new Map(),writes=[];
const openRoom=async page=>{const button=page.getByRole('button',{name:'3D Room',exact:true});if(!await button.isVisible())await page.getByRole('tab',{name:'Booking details',exact:true}).click();await button.click();const box=await page.locator('.booking-room-dialog').boundingBox();const viewport=page.viewportSize();for(const [key,wanted] of Object.entries({x:0,y:0,...viewport}))assert.ok(Math.abs(box[key]-wanted)<1,`${key}: ${box[key]} must fill ${wanted}`);assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).zoom),'0.9');};
const engineStub=`export function createSetupSimulation(host,config,onSelect,onStatus){window.roomEngine={config,onSelect};host.innerHTML='<canvas style="width:100%;height:100%"></canvas>';onStatus({loading:false,failed:0});return Promise.resolve(new Proxy({dispose(){host.innerHTML='';},cameraPose(){return null;}},{get:(target,key)=>target[key]||(()=>{})}));}`;
const mockApi=async page=>page.route('**/api/**',async route=>{
 const url=new URL(route.request().url()),room=url.pathname.match(/\/service-requests\/(room-(?:one|two))\/room$/);
 if(room){if(route.request().method()==='PUT'){const data=route.request().postDataJSON();writes.push({id:room[1],data});saved.set(room[1],{...data,revision:data.revision+1});}return route.fulfill({json:{layout:saved.get(room[1])||null}});}
 return route.fulfill({json:{items:[],catalog:[],equipment:[{id:'speaker',name:'Speaker',category:'sound',stock:10}],steps:{}}});
});
try{for(const width of process.env.ROOM_REAL_ONLY?[]:[1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',error=>errors.push(error.message));await mockApi(page);await page.route('**/src/echo/setupSimulationEngine*',route=>route.fulfill({contentType:'application/javascript',body:engineStub}));
 await page.goto(`${base}/tests/booking/room.html?booking=room-one`);
 await openRoom(page);
 await page.getByRole('button',{name:'Select objects',exact:true}).waitFor({state:'visible'});
 await page.waitForFunction(()=>window.roomEngine?.config.movable===true);
 assert.equal(await page.locator('.booking-room-heading h2').count(),0);
 assert.match(await page.locator('.booking-room').getAttribute('aria-label'),/Wedding/);
 await page.evaluate(()=>{const {config}=window.roomEngine;config.positions['speaker:0']={x:2,z:1,rotation:Math.PI/2};config.onPositionsChange(config.positions);});
 await page.getByRole('button',{name:'Save room layout',exact:true}).click();await page.getByText('Room layout saved. The client can see this arrangement.',{exact:true}).waitFor();
 assert.equal(writes.at(-1).id,'room-one');assert.deepEqual(writes.at(-1).data.positions['speaker:0'],{x:2,z:1,rotation:Math.PI/2});assert.equal(writes.at(-1).data.plan.guests,undefined,'private names are never sent');
 await page.getByRole('button',{name:'Back to booking',exact:true}).click();
 if(width===390)await page.getByRole('tab',{name:'Bookings',exact:true}).click();
 await page.getByRole('button',{name:'ECHO-TWO',exact:true}).click();await openRoom(page);
 await page.waitForFunction(()=>window.roomEngine?.config.items[0]?.quantity===2);
 assert.deepEqual(await page.evaluate(()=>window.roomEngine.config.positions),{},'second booking starts with a separate room');
 await page.getByRole('button',{name:'Back to booking',exact:true}).click();
 await page.goto(`${base}/tests/booking/room.html?client&booking=room-one`);await openRoom(page);
 await page.waitForFunction(()=>window.roomEngine?.config.movable===false);
 assert.deepEqual(await page.evaluate(()=>window.roomEngine.config.positions['speaker:0']),{x:2,z:1,rotation:Math.PI/2});
 assert.equal(await page.getByRole('button',{name:'Select objects',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Save room layout',exact:true}).count(),0);
 const bounds=await page.locator('.simulation-canvas').boundingBox();assert.ok(bounds.width>200&&bounds.height>200,JSON.stringify(bounds));
 assert.deepEqual(errors,[]);console.log(`PASS ${width}px: per-booking admin editor saves placement, isolates other bookings and reopens read-only for the owner`);await page.close();
}
 const page=await browser.newPage({viewport:{width:1440,height:900}});await mockApi(page);page.on('pageerror',error=>console.error('Room error:',error.message));
 await page.goto(`${base}/tests/booking/room.html?booking=room-one`);await openRoom(page);
 try{await page.waitForFunction(()=>document.querySelector('.simulation-canvas canvas')&& !document.querySelector('.simulation-view-status'),null,{timeout:60000});}catch(error){await page.screenshot({path:'/tmp/khalil-room-render-failure.png'});console.error(await page.locator('.booking-room').innerText());throw error;}
 await page.getByRole('button',{name:'Select objects',exact:true}).waitFor({state:'visible'});
 await page.screenshot({path:'/tmp/khalil-booking-room.png'});console.log('PASS: real WebGL room starts in the booking dialog');await page.close();
}finally{await browser.close();await server.close();}
