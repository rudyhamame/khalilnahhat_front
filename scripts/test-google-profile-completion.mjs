import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {missingProfileFields} from '../src/lib/profileCompletionCore.mjs';
const server=await createServer({server:{host:'127.0.0.1',port:5227,hmr:false},logLevel:'error'});await server.listen();
const base=`http://127.0.0.1:${server.httpServer.address().port}`;
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const incomplete=()=>({id:'google-client',username:'google-test',googleLinked:true,profileCompletionRequired:true,firstName:'Rudy',lastName:'',email:'client@gmail.com',phoneNumber:'',company:'',isAdmin:false,hasPassword:false,emailVerified:true,avatarVersion:0});
async function setup({width,height,lang='en'}){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];page.on('pageerror',error=>errors.push(error.message));let user=incomplete(),fail=false,writes=0;
 await page.addInitScript(({lang})=>{localStorage.setItem('khalil-auth-token',JSON.stringify('profile-test'));localStorage.setItem('echo-lang',lang);sessionStorage.setItem('echo-booking-submit-intent:v1',JSON.stringify({at:Date.now(),email:'client@gmail.com',signature:'reviewed-draft'}));},{lang});
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.hostname==='127.0.0.1'||['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)?route.continue():route.abort();});
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),method=route.request().method();
  if(url.pathname.endsWith('/auth/me'))return route.fulfill({json:{user}});
  if(url.pathname.endsWith('/bootstrap'))return route.fulfill({json:{archiveItems:[],liveStream:{isLive:false}}});
  if(url.pathname.endsWith('/auth/profile')&&method==='PATCH'){
   writes++;if(fail)return route.fulfill({status:503,json:{message:'Could not save your details. Please try again.'}});
   const body=route.request().postDataJSON();assert.equal(body.email,undefined);assert.equal(body.password,undefined);assert.deepEqual(missingProfileFields({...body,email:user.email}),[]);
   user={...user,...body,profileCompletionRequired:false};return route.fulfill({json:{user}});
  }
  return route.fulfill({json:{items:[],archiveItems:[],catalog:[],equipment:[],steps:{},enabled:false,rules:{},item:null}});
 });
 return {page,errors,get user(){return user;},get writes(){return writes;},fail:value=>{fail=value;}};
}
try{
 for(const dimensions of [{width:1440,height:1000},{width:768,height:1024},{width:390,height:844},{width:320,height:568},{width:844,height:390},{width:1920,height:1080,lang:'ar'},{width:390,height:667,lang:'ar'}]){
  const test=await setup(dimensions),{page}=test,ar=dimensions.lang==='ar';
  await page.goto(`${base}/complete-profile?next=%2Fdashboard%2Fprofile`,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('.pc-card').waitFor({state:'visible',timeout:60000});
  assert.equal(await page.locator('.pc-email input').inputValue(),'client@gmail.com');assert.equal(await page.locator('.pc-email input').getAttribute('readonly'),'');assert.equal(await page.locator('input[name=firstName]').inputValue(),'Rudy');
  await page.locator('.pc-submit').scrollIntoViewIfNeeded();
  const bounds=await page.locator('.pc-submit').boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=dimensions.width+1,JSON.stringify(bounds));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.locator('.pc-submit').click();assert.equal(test.writes,0,'missing required personal fields block submission');
  await page.locator('input[name=lastName]').fill('Client');await page.locator('input[name=phoneNumber]').fill('416');await page.locator('.pc-submit').click();assert.equal(test.writes,0,'partial phone cannot pass');await page.getByRole('alert').waitFor();
  await page.locator('input[name=phoneNumber]').fill('4165550123');
  await page.locator('.pc-photo summary').click();assert.equal(await page.locator('input[name=company]').getAttribute('required'),null);await page.locator('.pc-photo summary').click();
  if(dimensions.width===1440){
   test.fail(true);await page.locator('.pc-submit').click();await page.getByRole('alert').waitFor();assert.equal(await page.locator('input[name=lastName]').inputValue(),'Client');assert.equal(await page.locator('.pc-submit').isEnabled(),true);test.fail(false);
  }
  await page.locator('.pc-card').screenshot({path:`/tmp/google-profile-${dimensions.width}-${dimensions.height}-${ar?'ar':'en'}.png`});
  await Promise.all([page.waitForURL('**/dashboard/profile',{timeout:45000}),page.locator('.pc-submit').click()]);
  await page.locator('.cw-profile').waitFor({state:'visible',timeout:45000});assert.equal(test.user.phoneNumber,'+1 (416) 555-0123');assert.equal(await page.locator('[data-booking-field="customer.contactMethod"]').count(),0);assert.equal(await page.locator('.profile-completion-page').count(),0);
  assert.equal(await page.evaluate(()=>Boolean(sessionStorage.getItem('echo-booking-submit-intent:v1'))),true,'onboarding keeps the pending booking intent');
  assert.deepEqual(test.errors,[]);console.log(`PASS ${dimensions.width}x${dimensions.height} ${ar?'Arabic':'English'}: responsive form, required fields, optional photo, persisted profile and return to dashboard`);await page.close();
 }
 const gate=await setup({width:1280,height:800});await gate.page.goto(`${base}/dashboard/bookings`,{waitUntil:'domcontentloaded',timeout:90000});await gate.page.waitForURL('**/complete-profile?next=**');await gate.page.locator('.pc-card').waitFor();assert.equal(await gate.page.locator('.client-workspace').count(),0);console.log('PASS: a returning incomplete Google client cannot bypass onboarding through a dashboard link');await gate.page.close();
}finally{await browser.close();await server.close();}
