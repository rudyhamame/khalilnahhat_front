import test from 'node:test';
import assert from 'node:assert/strict';
import {signInDestination} from './signInDestination.mjs';

test('after sign-in clients and admins land on the main page unless they asked for a local page',()=>{
 assert.equal(signInDestination({isAdmin:false},null),'/');
 assert.equal(signInDestination({isAdmin:true},null),'/');
 assert.equal(signInDestination({isAdmin:false},'/dashboard'),'/');
 assert.equal(signInDestination({isAdmin:true},'/admin/equipments'),'/admin/equipments');
 assert.equal(signInDestination({isAdmin:false},'/#availability'),'/#availability');
 assert.equal(signInDestination({isAdmin:true},'//evil.example'),'/');
});

test('ordinary login never resumes an old booking submission for clients or admins',()=>{
 for(const isAdmin of [false,true])for(const path of ['/booking/complete','/echo-ai','/#event-order','/echo-ai?send=1','/echo-ai?send=1&old=1','/login?booking=1'])assert.equal(signInDestination({isAdmin},path),'/');
 assert.equal(signInDestination({isAdmin:false},'/echo-ai?send=1',{resumeBooking:true}),'/booking/complete');
});

test('Google clients complete their profile before continuing, including pending booking handoffs',()=>{
 const user={googleLinked:true,firstName:'Rudy',lastName:'',email:'client@gmail.com',phoneNumber:'',preferredContact:'email'};
 assert.equal(signInDestination(user,null),'/complete-profile?next=%2F');
 assert.equal(signInDestination(user,'/echo-ai?send=1',{resumeBooking:true}),'/complete-profile?next=%2Fbooking%2Fcomplete');
 const ready={...user,lastName:'Client',phoneNumber:'+1 (416) 555-0123',phoneContact:'call'};
 assert.equal(signInDestination(ready,'/echo-ai?send=1',{resumeBooking:true}),'/booking/complete');
 assert.equal(signInDestination({...user,isAdmin:true},'/admin'),'/admin');
});

test('profile completion returns only to safe local pages',async()=>{
 const {profileCompletionReturn}=await import('./signInDestination.mjs');
 assert.equal(profileCompletionReturn('?next=%2Fbooking%2Fcomplete'),'/booking/complete');
 assert.equal(profileCompletionReturn('?next=%2Fmusic%3Fplay%3Dmix'),'/music?play=mix');
 for(const next of ['https://evil.example','//evil.example','/\\evil.example','/login','/complete-profile','/\nevil'])assert.equal(profileCompletionReturn('?next='+encodeURIComponent(next)),'/');
});
