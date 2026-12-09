import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5211,strictPort:false,hmr:false},logLevel:'error'});await server.listen();
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--enable-unsafe-swiftshader']});
const base=`http://127.0.0.1:${server.httpServer.address().port}`,saved=new Map(),privateCharts=new Map(),writes=[];
const openRoom=async page=>{const button=page.getByRole('button',{name:'3D Room',exact:true});if(!await button.isVisible())await page.getByRole('tab',{name:'Booking details',exact:true}).click();await button.click();const box=await page.locator('.booking-room-dialog').boundingBox();const viewport=page.viewportSize();for(const [key,wanted] of Object.entries({x:0,y:0,...viewport}))assert.ok(Math.abs(box[key]-wanted)<1,`${key}: ${box[key]} must fill ${wanted}`);assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).zoom),'0.9');};
const engineStub=`export function createSetupSimulation(host,config,onSelect,onStatus){window.roomEngine={config,onSelect};host.innerHTML='<canvas style="width:100%;height:100%"></canvas>';onStatus({loading:false,failed:0});return Promise.resolve(new Proxy({dispose(){host.innerHTML='';},cameraPose(){return {position:[1,2,3],target:[0,0,0]};},restoreCamera(pose){window.roomEngine.restoredCamera=pose;}},{get:(target,key)=>target[key]||(()=>{})}));}`;
const mockApi=async page=>page.route('**/api/**',async route=>{
 const url=new URL(route.request().url()),seating=url.pathname.match(/\/service-requests\/(room-(?:one|two))\/seating$/);
 if(seating){if(route.request().method()==='PUT'){const data=route.request().postDataJSON();privateCharts.set(seating[1],{...data,revision:data.revision+1});}return route.fulfill({json:{plan:privateCharts.get(seating[1])||null}});}
 const room=url.pathname.match(/\/service-requests\/(room-(?:one|two))\/room$/);
 if(room){if(route.request().method()==='PUT'){const data=route.request().postDataJSON();writes.push({id:room[1],data,method:'PUT'});saved.set(room[1],{...data,revision:data.revision+1});}if(route.request().method()==='PATCH'){const data=route.request().postDataJSON(),previous=saved.get(room[1]);writes.push({id:room[1],data,method:'PATCH'});saved.set(room[1],{...previous,positions:{...previous.positions,...data.furniturePositions},plan:{...previous.plan,columns:data.columns,tables:data.tables},revision:data.revision+1});}return route.fulfill({json:{layout:saved.get(room[1])||null}});}
 return route.fulfill({json:{items:[],catalog:[],equipment:[{id:'speaker',name:'Speaker',category:'sound',stock:10}],steps:{}}});
});
try{for(const width of process.env.ROOM_REAL_ONLY?[]:[1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',error=>errors.push(error.message));await mockApi(page);await page.route('**/src/echo/setupSimulationEngine*',route=>route.fulfill({contentType:'application/javascript',body:engineStub}));
 await page.goto(`${base}/tests/booking/room.html?booking=room-one`,{waitUntil:'domcontentloaded'});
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
 await page.goto(`${base}/tests/booking/room.html?client&booking=room-one`,{waitUntil:'domcontentloaded'});await openRoom(page);
 await page.waitForFunction(()=>window.roomEngine?.config.movable===false);
 assert.equal(await page.getByRole('button',{name:'Back to booking',exact:true}).evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(27, 43, 52)');
 assert.deepEqual(await page.evaluate(()=>window.roomEngine.config.positions['speaker:0']),{x:2,z:1,rotation:Math.PI/2});
 assert.equal(await page.getByRole('button',{name:'Select objects',exact:true}).count(),1);assert.equal(await page.getByRole('button',{name:'Save room layout',exact:true}).count(),0);
 await page.getByRole('button',{name:'Room options',exact:true}).click();await page.getByRole('button',{name:'Seating chart',exact:true}).click();
 await page.getByRole('spinbutton',{name:'Columns',exact:true}).fill('1');await page.getByRole('spinbutton',{name:'Columns',exact:true}).press('Tab');
 await page.getByRole('spinbutton',{name:'Tables',exact:true}).fill('0');await page.getByRole('spinbutton',{name:'Tables',exact:true}).press('Tab');
 await page.evaluate(()=>{const {config}=window.roomEngine;config.positions['room:table:1']={x:-3,z:2,rotation:0};config.positions['room:column:1']={x:3,z:3,rotation:0};config.onPositionsChange(config.positions);});
 await page.getByRole('button',{name:'Save room settings',exact:true}).click();await page.getByText('Room settings, furniture positions and private seating chart saved.',{exact:true}).waitFor();
 assert.deepEqual(writes.at(-1).data,{revision:saved.get('room-one').revision-1,columns:1,tables:0,furniturePositions:{'room:table:1':{x:-3,z:2,rotation:0},'room:column:1':{x:3,z:3,rotation:0}}});assert.equal(writes.at(-1).method,'PATCH');
 assert.deepEqual(saved.get('room-one').positions['speaker:0'],{x:2,z:1,rotation:Math.PI/2});
 await page.getByRole('button',{name:'Close seating chart',exact:true}).click();
 const bounds=await page.locator('.simulation-canvas').boundingBox();assert.ok(bounds.width>200&&bounds.height>200,JSON.stringify(bounds));
 assert.deepEqual(errors,[]);console.log(`PASS ${width}px: admin placement persists; client saves table/column counts without changing equipment`);await page.close();
}
 if(!process.env.ROOM_REAL_ONLY){
  const page=await browser.newPage({viewport:{width:1440,height:900}});await mockApi(page);await page.route('**/src/echo/setupSimulationEngine*',route=>route.fulfill({contentType:'application/javascript',body:engineStub}));
  saved.set('room-one',{positions:{},extras:{cake:false,sweetheart:false},plan:{room:{auto:true,width:14,depth:12},columns:0,tables:null},revision:0});
  await page.goto(`${base}/tests/booking/room.html?client&booking=room-one&guests=150`,{waitUntil:'domcontentloaded'});await openRoom(page);
  await page.getByRole('button',{name:'Room options',exact:true}).click();await page.getByRole('button',{name:'Seating chart',exact:true}).click();
  await page.getByRole('spinbutton',{name:'Tables',exact:true}).fill('2');await page.getByRole('spinbutton',{name:'Tables',exact:true}).press('Tab');
  await page.waitForFunction(()=>window.roomEngine?.config.plan.tables===2&&window.roomEngine.config.width>=50);
  const sizing=await page.evaluate(async()=>{const {layoutRoomZones}=await import('/src/echo/simulationLayout.js'),config=window.roomEngine.config,zones=layoutRoomZones(config.guests,config.width,config.depth,config.plan);return {guests:zones.tables.map(table=>table.guests),chairs:zones.tables.map(table=>table.chairs.length),omitted:zones.omitted,size:zones.tables[0].size};});
  assert.deepEqual(sizing.guests,[75,75]);assert.deepEqual(sizing.chairs,[75,75]);assert.equal(sizing.omitted,0);assert.ok(sizing.size>8);assert.equal(await page.evaluate(()=>window.roomEngine.restoredCamera),undefined,'the camera fits an automatically enlarged room');console.log('PASS: client table-count control grows two tables to seat all 150 guests');await page.close();
 }
 if(!process.env.ROOM_NO_RENDER){
 const realLayout=saved.get('room-one')||{positions:{},extras:{cake:false,sweetheart:false},revision:0};realLayout.plan={room:{auto:false,width:20,depth:16},columns:1,tables:1};realLayout.positions={...realLayout.positions,'speaker:0':{x:-6,z:-4,rotation:0}};saved.set('room-one',realLayout);
 const page=await browser.newPage({viewport:{width:960,height:720}});await mockApi(page);page.on('pageerror',error=>console.error('Room error:',error.message));
 await page.route('**/src/echo/setupSimulationEngine*',async route=>{const response=await route.fetch();let body=await response.text();body=body.replace(/(const scene\s*=\s*new THREE.Scene\(\);?)/,'$1;window.roomTestScene=scene;window.roomTestThree=THREE;').replace(/(const camera\s*=\s*new THREE.PerspectiveCamera\([^;]+;)/,'$1;window.roomTestCamera=camera;');body=body.replace(/(const renderer\s*=\s*new THREE.WebGLRenderer\([^;]+;)/,'$1;window.roomTestRenderer=renderer;').replace(/renderer\.setPixelRatio\([^;]+;/,'renderer.setPixelRatio(.5);');body=body.replace(/return \{\s*resizeRoom:/,'return window.roomTestEngine={resizeRoom:');await route.fulfill({response,body});});
 await page.goto(`${base}/tests/booking/room.html?client&booking=room-one`,{waitUntil:'domcontentloaded'});await openRoom(page);
 try{await page.waitForFunction(()=>document.querySelector('.simulation-canvas canvas')&& !document.querySelector('.simulation-view-status'),null,{timeout:60000});}catch(error){await page.screenshot({path:'/tmp/khalil-room-render-failure.png'});console.error(await page.locator('.booking-room').innerText());throw error;}
 // Render one frame per assertion instead of saturating the software GPU.
 await page.evaluate(()=>window.roomTestRenderer.setAnimationLoop(null));
 assert.equal(await page.getByRole('button',{name:'Select objects',exact:true}).count(),1);
 const visibleNames=()=>page.evaluate(()=>window.roomTestScene.children.filter(item=>item.name.startsWith('rental-indicator:')&&item.visible).length);
 assert.equal(await visibleNames(),0,'equipment names start hidden');
 const point=await page.evaluate(()=>{const group=window.roomTestScene.children.find(item=>item.userData.unit?.id==='speaker');let mesh;group.traverse(item=>{if(!mesh&&item.isMesh&&!item.userData.collisionOnly)mesh=item;});const vector=new window.roomTestThree.Box3().setFromObject(mesh).getCenter(new window.roomTestThree.Vector3()).project(window.roomTestCamera);const rect=document.querySelector('.simulation-canvas canvas').getBoundingClientRect();return {x:rect.x+(vector.x+1)*rect.width/2,y:rect.y+(1-vector.y)*rect.height/2};});
 await page.mouse.click(point.x,point.y);assert.equal(await visibleNames(),1,'tapping client equipment reveals its name without edit access');
 await page.mouse.click(page.viewportSize().width-10,page.viewportSize().height-50);assert.equal(await visibleNames(),0,'tapping empty room hides the name');
 await page.mouse.move(page.viewportSize().width-10,page.viewportSize().height-50);await page.mouse.down();await page.mouse.move(page.viewportSize().width-50,page.viewportSize().height-80,{steps:5});await page.mouse.up();assert.equal(await visibleNames(),0,'camera drag does not reveal labels');
 await page.mouse.click(point.x,point.y);
 const equipmentBefore=await page.evaluate(()=>{const group=window.roomTestScene.children.find(item=>item.userData.unit?.id==='speaker');return group.position.toArray();});
 await page.getByRole('button',{name:'Select objects',exact:true}).click();
 for(const kind of ['table','column']){const changed=await page.evaluate(kind=>{const group=window.roomTestScene.children.find(item=>item.userData.unit?.kind===kind),engine=window.roomTestEngine;engine.select(group.userData.unit.key);const before=group.position.x;for(const delta of [.3,-.3,.6,-.6]){engine.move('x',before+delta);if(Math.abs(group.position.x-before)>.1)break;}engine.rotateTo(group.rotation.y);return Math.abs(group.position.x-before)>.1;},kind);assert.ok(changed,`client can move the ${kind}`);}
 await page.getByRole('button',{name:'Save room settings',exact:true}).click();await page.getByText('Room settings, furniture positions and private seating chart saved.',{exact:true}).waitFor();
 assert.ok(writes.at(-1).data.furniturePositions['room:table:1']);assert.ok(writes.at(-1).data.furniturePositions['room:column:1']);
 assert.deepEqual(await page.evaluate(()=>window.roomTestScene.children.find(item=>item.userData.unit?.id==='speaker').position.toArray()),equipmentBefore);
 await page.evaluate(()=>window.roomTestRenderer.render(window.roomTestScene,window.roomTestCamera));
 await page.screenshot({path:'/tmp/khalil-booking-room.png'});console.log('PASS: real client room starts without equipment names; tap reveals one name, empty tap hides it, camera drag leaves names hidden; client moves and saves tables and columns');await page.close();
 }
}finally{await browser.close();await server.close();}
