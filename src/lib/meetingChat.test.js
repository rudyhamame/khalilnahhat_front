import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeMeetingMessages,meetingMessageStatus} from './meetingChat.js';

test('edits and receipts update the original message without reordering or stale-response regressions',()=>{
 const original=[{seq:1,text:'Before'},{seq:3,text:'Later'}];
 const edited=mergeMeetingMessages(original,[{seq:1,revision:7,text:'After',editedAt:'now',seenAt:'now'}]);
 assert.deepEqual(edited.map(item=>item.seq),[1,3]);assert.equal(edited[0].text,'After');
 const stale=mergeMeetingMessages(edited,[{seq:1,revision:5,text:'Before'}]);assert.equal(stale[0].text,'After');assert.equal(stale[0].seenAt,'now');
 assert.equal(mergeMeetingMessages(stale,[edited[0]]).length,2);
});
test('receipt states advance from sent to delivered to seen',()=>{
 assert.equal(meetingMessageStatus({}),'sent');
 assert.equal(meetingMessageStatus({deliveredAt:'now'}),'delivered');
 assert.equal(meetingMessageStatus({deliveredAt:'now',seenAt:'later'}),'seen');
});
