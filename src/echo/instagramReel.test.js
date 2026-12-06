import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {instagramReelUrl} from '../lib/instagramReel.js';
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});after(()=>server.close());
const {InstagramReelEditor}=await server.ssrLoadModule('/src/echo/GalleryDialogs.jsx');
const {default:Embed}=await server.ssrLoadModule('/src/echo/InstagramReel.jsx');
test('Add Reel asks for an Instagram link and publish state, without a video upload',()=>{
 const html=renderToStaticMarkup(createElement(InstagramReelEditor,{onSave(){},onClose(){}}));
 assert.match(html,/Add Reel/);assert.match(html,/Instagram Reel link/);assert.match(html,/type="url"/);assert.match(html,/Published on the Music page/);assert.doesNotMatch(html,/type="file"/);
 const edit=renderToStaticMarkup(createElement(InstagramReelEditor,{item:{title:'Reel',mediaUrl:'https://www.instagram.com/reel/ABC/'},onSave(){},onClose(){}}));assert.match(edit,/Edit Instagram Reel/);assert.match(edit,/value="https:\/\/www.instagram.com\/reel\/ABC\/"/);
});
test('embed retains a safe Instagram fallback link',()=>{
 assert.equal(instagramReelUrl('https://instagram.com/reel/ABC/?tracking=1'),'https://www.instagram.com/reel/ABC/');
 assert.equal(instagramReelUrl('https://instagram.com.evil.test/reel/ABC/'),null);
 const html=renderToStaticMarkup(createElement(Embed,{url:'https://www.instagram.com/reel/ABC/'}));assert.match(html,/Open on Instagram/);assert.match(html,/rel="noopener noreferrer"/);
});

test('standalone Reels management offers link creation and keeps uploads in Gallery',async()=>{
 const {default:ReelsAdmin}=await server.ssrLoadModule('/src/echo/ReelsAdmin.jsx');
 const html=renderToStaticMarkup(createElement(ReelsAdmin,{token:'test'}));
 assert.match(html,/aria-label="Reels"/);assert.match(html,/Add Reel/);assert.match(html,/Search Reels/);assert.doesNotMatch(html,/type="file"/);
 const {default:GalleryAdmin}=await server.ssrLoadModule('/src/echo/GalleryAdmin.jsx');
 const gallery=renderToStaticMarkup(createElement(GalleryAdmin,{token:'test'}));
 assert.match(gallery,/Add assets/);assert.doesNotMatch(gallery,/Add Reel/);
 const {default:Workspace}=await server.ssrLoadModule('/src/components/AdminWorkspace.jsx');
 const workspace=renderToStaticMarkup(createElement(Workspace,{activeKey:'reels'}));
 assert.match(workspace,/href="\/admin\/echo\?tab=reels"[^>]*aria-current="page"/);
});
