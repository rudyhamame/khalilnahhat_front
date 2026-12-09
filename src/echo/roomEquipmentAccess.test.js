import test from 'node:test';import assert from 'node:assert/strict';
import {canMoveRoomItem} from './roomEquipmentAccess.js';
test('public and client previews cannot move equipment; administrators can edit all or one chosen item',()=>{
 const speaker={id:'speaker'},mic={id:'microphone'};
 for(const config of [{},{movable:false},{movable:'true'}])assert.equal(canMoveRoomItem(config,speaker),false);
 assert.equal(canMoveRoomItem({movable:true},speaker),true);assert.equal(canMoveRoomItem({movableId:'speaker'},speaker),true);assert.equal(canMoveRoomItem({movableId:'speaker'},mic),false);
});

test('client furniture editing moves only room tables and columns, while admin editing covers equipment too',()=>{
 const client={movable:false,movableFurniture:true};
 for(const kind of ['table','column'])assert.equal(canMoveRoomItem(client,{id:`room-${kind}`,kind}),true);
 for(const item of [{id:'speaker',kind:'speaker'},{id:'rental-table',kind:'table'},{id:'room-cake',kind:'cake'},{id:'room-sweetheart',kind:'sweetheart'}])assert.equal(canMoveRoomItem(client,item),false);
 assert.equal(canMoveRoomItem({movableFurniture:'true'},{id:'room-table',kind:'table'}),false);
 assert.equal(canMoveRoomItem({movable:true,movableFurniture:true},{id:'speaker',kind:'speaker'}),true);
});
