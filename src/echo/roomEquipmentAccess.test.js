import test from 'node:test';import assert from 'node:assert/strict';
import {canMoveRoomItem} from './roomEquipmentAccess.js';
test('public and client previews cannot move equipment; administrators can edit all or one chosen item',()=>{
 const speaker={id:'speaker'},mic={id:'microphone'};
 for(const config of [{},{movable:false},{movable:'true'}])assert.equal(canMoveRoomItem(config,speaker),false);
 assert.equal(canMoveRoomItem({movable:true},speaker),true);assert.equal(canMoveRoomItem({movableId:'speaker'},speaker),true);assert.equal(canMoveRoomItem({movableId:'speaker'},mic),false);
});
