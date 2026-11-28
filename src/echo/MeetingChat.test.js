import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});after(()=>server.close());
const {default:Chat}=await server.ssrLoadModule('/src/echo/MeetingChat.jsx');
test('chat exposes editing only for authored messages and labels all three receipt states',()=>{
 const messages=[{seq:1,from:'guest',text:'Sent',canEdit:true},{seq:2,from:'guest',text:'Delivered',canEdit:true,deliveredAt:'now'},{seq:3,from:'guest',text:'Seen',canEdit:true,deliveredAt:'now',seenAt:'now',editedAt:'now'},{seq:4,from:'host',text:'Incoming',canEdit:false}];
 for(const ar of [false,true]){
  const html=renderToStaticMarkup(createElement(Chat,{messages,role:'guest',ready:true,text:'',ar}));
  for(const status of ['sent','delivered','seen'])assert.ok(html.includes(`meeting-chat-receipt is-${status}`));
  assert.equal((html.match(/class="meeting-chat-edit-toggle"/g)||[]).length,3);
  assert.ok(html.includes(ar?'معدّلة':'Edited'));assert.match(html,/data-message="4" data-unseen=""/);
 }
});
