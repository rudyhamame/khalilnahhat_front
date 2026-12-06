import test from 'node:test';import assert from 'node:assert/strict';
import {compareReelOrder,moveReel} from './reelOrder.js';
test('Reel ordering keeps saved positions then newest unsorted Reels',()=>{
 assert.deepEqual([{id:'a',reelOrder:1},{id:'c'},{id:'b',reelOrder:0},{id:'d'}].sort(compareReelOrder).map(row=>row.id),['b','a','d','c']);
});
test('arrows stage a new order without changing the saved list and respect boundaries',()=>{
 const rows=[{id:'a'},{id:'b'},{id:'c'}];assert.deepEqual(moveReel(rows,'a',1).map(row=>row.id),['b','a','c']);assert.deepEqual(rows.map(row=>row.id),['a','b','c']);assert.equal(moveReel(rows,'a',-1),rows);assert.equal(moveReel(rows,'c',1),rows);
});
