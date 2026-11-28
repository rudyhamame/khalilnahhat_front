import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canScrollHorizontally,preventWorkspaceHistorySwipe} from './workspaceNavigationGestures.js';
const node=(left=0,direction='ltr')=>({nodeType:1,scrollWidth:600,clientWidth:200,scrollLeft:left,scrollHeight:800,clientHeight:200,scrollTop:0,hasAttribute:()=>false,contains(target){for(let node=target;node;node=node.parentElement)if(node===this)return true;return false;},ownerDocument:{defaultView:{getComputedStyle:()=>({overflowX:'auto',overflowY:'auto',direction})}}});
test('horizontal scrolling stays available in both directions, including RTL, until its boundary',()=>{
 const rail=node(100);assert.equal(canScrollHorizontally(rail,rail,-30),true);assert.equal(canScrollHorizontally(rail,rail,30),true);
 rail.scrollLeft=0;assert.equal(canScrollHorizontally(rail,rail,-30),false);rail.scrollLeft=400;assert.equal(canScrollHorizontally(rail,rail,30),false);
 const rtl=node(-100,'rtl');assert.equal(canScrollHorizontally(rtl,rtl,-30),true);rtl.scrollLeft=-400;assert.equal(canScrollHorizontally(rtl,rtl,-30),false);
});
test('workspace blocks unconsumed history swipes and preserves vertical scroll, pinch zoom and handled carousel gestures',()=>{
 const listeners=new Map(),workspace=node();workspace.scrollWidth=200;workspace.addEventListener=(name,fn)=>listeners.set(name,fn);workspace.removeEventListener=name=>listeners.delete(name);
 workspace.ownerDocument.addEventListener=workspace.addEventListener;workspace.ownerDocument.removeEventListener=workspace.removeEventListener;
 const cleanup=preventWorkspaceHistorySwipe(workspace);
 const send=(type,props)=>{let blocked=false;listeners.get(type)({target:workspace,cancelable:true,preventDefault(){blocked=true;},...props});return blocked;};
 assert.equal(send('wheel',{deltaX:-100,deltaY:0}),true);
 assert.equal(send('wheel',{deltaX:0,deltaY:100}),false);
 assert.equal(send('wheel',{deltaX:100,deltaY:0,ctrlKey:true}),false);
 assert.equal(send('wheel',{deltaX:100,deltaY:0,defaultPrevented:true}),false);
 const rail=node(100);rail.parentElement=workspace;
 assert.equal(send('wheel',{target:rail,deltaX:100,deltaY:0}),true);assert.equal(rail.scrollLeft,200);
 assert.equal(send('wheel',{deltaX:2,deltaY:100}),true);assert.equal(workspace.scrollTop,100);
 assert.equal(send('wheel',{target:node(),deltaX:100,deltaY:0}),false);
 rail.scrollLeft=0;assert.equal(send('wheel',{target:rail,deltaX:-100,deltaY:0}),true);assert.equal(rail.scrollLeft,0);
 send('touchstart',{touches:[{clientX:10,clientY:100}]});assert.equal(send('touchmove',{touches:[{clientX:80,clientY:103}]}),true);
 send('touchstart',{touches:[{clientX:10,clientY:100}]});assert.equal(send('touchmove',{touches:[{clientX:12,clientY:180}]}),false);
 send('touchstart',{touches:[{clientX:10,clientY:100},{clientX:20,clientY:110}]});assert.equal(send('touchmove',{touches:[{clientX:80,clientY:100},{clientX:30,clientY:110}]}),false);
 cleanup();assert.equal(listeners.size,0);
});
