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
