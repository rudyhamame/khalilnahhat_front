import test from 'node:test';import assert from 'node:assert/strict';
import {migrateGuestDraft} from './guestDraftMigration.js';
import {accountEventDraft} from './accountEventDraft.js';
import {createEventOrder,updateOrderField} from './eventOrderCore.mjs';
const order=updateOrderField(createEventOrder(),'event.type','wedding');
test('migration waits for the confirmed account draft before deleting the guest copy or allowing submission',async()=>{
 let confirm;const events=[];
 const client=accountEventDraft(async(_path,options)=>{if(!options)return {item:null};events.push('save');return new Promise(resolve=>{confirm=()=>resolve({item:{order:options.body.order,draftId:options.body.draftId,version:1}});});});await client.load();
 const migration=migrateGuestDraft({client,order,draftId:'guest-id',clearGuest:()=>events.push('delete-guest')}).then(()=>events.push('submit'));
 await new Promise(setImmediate);assert.deepEqual(events,['save']);confirm();await migration;assert.deepEqual(events,['save','delete-guest','submit']);
});
test('failed, conflicting or stale account saves keep the guest recovery copy and prevent submission',async()=>{
 for(const mode of ['offline','conflict','stale']){
 let deleted=false;const client=accountEventDraft(async(_path,options)=>{if(!options)return {item:null};if(mode==='stale')return {item:{order:createEventOrder(),draftId:'guest-id',version:1}};throw Object.assign(new Error(mode),{status:mode==='conflict'?409:503});});await client.load();
 await assert.rejects(migrateGuestDraft({client,order,draftId:'guest-id',clearGuest:()=>{deleted=true;}}),/browser copy is still available/);assert.equal(deleted,false);
 }
});
test('a changed account or unmounted handoff cannot delete the browser draft',async()=>{
 let deleted=false;assert.equal(await migrateGuestDraft({client:{save:async()=>true},order,draftId:'guest-id',isCurrent:()=>false,clearGuest:()=>{deleted=true;}}),false);assert.equal(deleted,false);
});
test('attachments migrate before account save; local files clear only after the confirmed save',async()=>{
 const events=[];const pending={url:'pending:'+'a'.repeat(64),sha256:'a'.repeat(64),name:'Photo'};const uploaded={...pending,url:'https://example.test/photo.jpg'};
 const result=await migrateGuestDraft({client:{save:async saved=>{events.push('save');assert.deepEqual(saved.references.photos,[uploaded]);return true;}},order:{...order,references:{photos:[pending],files:[]}},draftId:'guest-id',upload:async()=>{events.push('upload');return [uploaded];},clearGuest:()=>events.push('delete-guest'),unstage:async()=>events.push('delete-file')});
 assert.deepEqual(events,['upload','save','delete-guest','delete-file']);assert.deepEqual(result.references.photos,[uploaded]);
});
