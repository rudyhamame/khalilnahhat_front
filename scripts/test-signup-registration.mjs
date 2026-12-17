import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const server=await createServer({server:{host:'127.0.0.1',port:5228,hmr:false},logLevel:'error'});await server.listen();
const base=`http://localhost:${server.httpServer.address().port}`;
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
async function scenario({width,height,ar=false,google=false}){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});let account=null,created=0,codeSent=0,googleStarted=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({ar})=>{
  localStorage.setItem('echo-lang',ar?'ar':'en');localStorage.setItem('khalil-auth-return','/dashboard/room');sessionStorage.setItem('echo-booking-submit-intent:v1','keep-this-draft-intent');
  let config;window.google={accounts:{id:{initialize(value){config=value;},renderButton(host,options){const button=document.createElement('button');button.type='button';button.textContent='Test Google';button.onclick=()=>config.callback({credential:'verified-google',state:options.state});host.replaceChildren(button);}}}};
 },{ar});
 await page.route('**/*',route=>{const host=new URL(route.request().url()).hostname;return ['localhost','fonts.googleapis.com','fonts.gstatic.com'].includes(host)?route.continue():route.abort();});
 const profile={id:'new-client',firstName:'Rudy',lastName:'Client',email:'client@gmail.com',phoneNumber:'+1 (416) 555-0123',company:'',emailVerified:true,profileCompletionRequired:false,isAdmin:false,googleLinked:google,avatarVersion:0,hasPassword:!google};
 await page.route('**/api/**',async route=>{
  const {pathname}=new URL(route.request().url());
  if(pathname.endsWith('/auth/me'))return account?route.fulfill({json:{user:account}}):route.fulfill({status:401,json:{message:'No active session.'}});
  if(pathname.endsWith('/bootstrap'))return route.fulfill({json:{archiveItems:[],liveStream:{isLive:false}}});
  if(pathname.endsWith('/auth/google/config'))return route.fulfill({json:{configured:true,clientId:'test.apps.googleusercontent.com',nonce:'nonce'}});
  if(pathname.endsWith('/auth/google')){assert.equal(route.request().postDataJSON().mode,'signup');googleStarted++;return route.fulfill({json:{pending:true,signupToken:'a'.repeat(64),expiresAt:Date.now()+900000,profile:{firstName:'Rudy',lastName:'Client',email:'client@gmail.com',phoneNumber:'',company:'',emailVerified:true,googleLinked:true,profileCompletionRequired:true}}});}
  if(pathname.endsWith('/auth/google/complete')){const body=route.request().postDataJSON();assert(body.firstName&&body.lastName&&body.phoneNumber);assert.equal(body.company,'');assert.equal(body.email,undefined);created++;account=profile;return route.fulfill({json:{token:'new-session',user:account}});}
  if(pathname.endsWith('/auth/signup')){const body=route.request().postDataJSON();assert(body.firstName&&body.lastName&&body.phoneNumber&&body.password&&body.email);assert.equal(body.company,'');codeSent++;return route.fulfill({status:202,json:{pending:true,email:body.email}});}
  if(pathname.endsWith('/auth/signup/verify')){if(route.request().postDataJSON().code!=='123456')return route.fulfill({status:400,json:{message:'That code is not right.'}});created++;account=profile;return route.fulfill({json:{token:'new-session',user:account}});}
  return route.fulfill({json:{items:[],archiveItems:[],catalog:[],equipment:[],steps:{},enabled:false,rules:{},item:null}});
 });
 try{
  await page.goto(base+'/login?mode=signup',{waitUntil:'domcontentloaded',timeout:90000});
  if(google){await page.locator('.access-google-button button:visible').first().click();}
  else{const form=page.locator('.access-content[data-mode=signup] .access-form');await form.waitFor({state:'visible'});assert.equal(await form.locator('input').count(),1);await form.locator('input[type=email]').fill('client@gmail.com');await form.locator('button[type=submit]').click();}
  await page.waitForURL('**/complete-profile?**');await page.locator('.pc-card').waitFor();assert.equal(created,0);assert.equal(codeSent,0);
  assert.equal(await page.locator('[name=preferredContact],[name=phoneContact]').count(),0);assert.equal(await page.locator('input[name=company]').getAttribute('required'),null);
  await page.locator('.pc-submit').click();assert.equal(created,0);assert.equal(codeSent,0);
  if(!google){await page.locator('input[name=firstName]').fill('Rudy');await page.locator('input[name=lastName]').fill('Client');await page.locator('input[name=password]').fill('GoodPassword123');await page.locator('input[name=confirmPassword]').fill('Mismatch123');}
  await page.locator('input[name=phoneNumber]').fill('4165550123');
  if(!google){await page.locator('.pc-submit').click();await page.getByRole('alert').waitFor();assert.equal(codeSent,0);await page.locator('input[name=confirmPassword]').fill('GoodPassword123');}
  await page.locator('.pc-submit').scrollIntoViewIfNeeded();await page.screenshot({path:`/tmp/signup-${google?'google':'email'}-${width}-${ar?'ar':'en'}.png`,fullPage:true});
  if(google){await Promise.all([page.waitForURL('**/dashboard/room'),page.locator('.pc-submit').click()]);assert.equal(googleStarted,1);assert.equal(created,1);assert.equal(codeSent,0);}
  else{
   await page.locator('.pc-submit').click();await page.locator('input[name=verificationCode]').waitFor();assert.equal(created,0);assert.equal(codeSent,1);
   assert.equal(await page.evaluate(()=>JSON.stringify(sessionStorage).includes('GoodPassword123')),false);
   await page.locator('input[name=verificationCode]').fill('000000');await page.locator('.pc-submit').click();await page.getByRole('alert').waitFor();assert.equal(created,0);
   await page.locator('input[name=verificationCode]').fill('123456');await Promise.all([page.waitForURL('**/dashboard/room'),page.locator('.pc-submit').click()]);assert.equal(created,1);
  }
  assert.equal(account.company,'');assert.equal(account.phoneNumber,'+1 (416) 555-0123');assert.deepEqual(errors,[]);console.log(`PASS ${google?'Google':'Email'} ${width}x${height} ${ar?'Arabic':'English'}: no account until complete required data${google?'':' and correct verification code'}; company optional`);
 }finally{await page.close();}
}
try{for(const dimensions of (process.env.SIGNUP_SMOKE?[{width:390,height:844},{width:320,height:568,ar:true}]:[{width:1440,height:1000},{width:390,height:844},{width:320,height:568,ar:true}]))for(const google of [false,true])await scenario({...dimensions,google});}finally{await browser.close();await server.close();}
