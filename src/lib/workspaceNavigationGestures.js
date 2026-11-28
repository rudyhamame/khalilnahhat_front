// Prevent browser history swipes at horizontal scroll boundaries without disabling
// carousels, tables, vertical scrolling, or pinch zoom inside the workspace.
export function canScrollHorizontally(target, boundary, delta) {
 for(let node=target?.nodeType===1?target:target?.parentElement;node;node=node.parentElement){
  const maximum=node.scrollWidth-node.clientWidth;
  if(maximum>1){
   const style=node.ownerDocument.defaultView.getComputedStyle(node);
   if(/^(auto|scroll)$/.test(style.overflowX)){
    const minimum=style.direction==='rtl'?-maximum:0,upper=style.direction==='rtl'?0:maximum;
    if(delta<0&&node.scrollLeft>minimum+1||delta>0&&node.scrollLeft<upper-1)return true;
   }
  }
  if(node===boundary)break;
 }
 return false;
}
export function preventWorkspaceHistorySwipe(workspace){
 let touch=null;
 const wheel=event=>{
  if(event.defaultPrevented||event.ctrlKey||!event.deltaX||!workspace.contains(event.target))return;
  // Cancel sideways wheel input in capture, including diagonal input and the
  // first event of a gesture. Letting it reach a boundary can start browser history.
  event.preventDefault();
  const horizontal=Math.abs(event.deltaX)>=Math.abs(event.deltaY);
  for(let node=event.target?.nodeType===1?event.target:event.target?.parentElement;node;node=node.parentElement){
   const style=node.ownerDocument.defaultView.getComputedStyle(node);
   const carousel=node.hasAttribute('data-horizontal-wheel');
   const axis=carousel||horizontal?'x':'y';
   const delta=(carousel?(horizontal?event.deltaX:event.deltaY):horizontal?event.deltaX:event.deltaY)*(event.deltaMode===1?20:event.deltaMode===2?(axis==='x'?node.clientWidth:node.clientHeight):1);
   const maximum=axis==='x'?node.scrollWidth-node.clientWidth:node.scrollHeight-node.clientHeight;
   if(maximum>1&&/^(auto|scroll)$/.test(axis==='x'?style.overflowX:style.overflowY)){
    const position=axis==='x'?node.scrollLeft:node.scrollTop;
    const minimum=axis==='x'&&style.direction==='rtl'?-maximum:0,upper=minimum<0?0:maximum;
    if(delta<0&&position>minimum+1||delta>0&&position<upper-1){
     if(axis==='x')node.scrollLeft+=delta;else node.scrollTop+=delta;
     break;
    }
   }
   if(node===workspace)break;
  }
 };
 const start=event=>{touch=event.touches.length===1?{x:event.touches[0].clientX,lastX:event.touches[0].clientX,y:event.touches[0].clientY}:null;};
 const move=event=>{
  if(!touch||event.touches.length!==1||event.defaultPrevented)return;
  const dx=touch.x-event.touches[0].clientX,dy=touch.y-event.touches[0].clientY;
  const delta=touch.lastX-event.touches[0].clientX;touch.lastX=event.touches[0].clientX;
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>5&&!canScrollHorizontally(event.target,workspace,delta)&&event.cancelable)event.preventDefault();
 };
 const end=()=>{touch=null;};
 const document=workspace.ownerDocument;
 document.addEventListener('wheel',wheel,{capture:true,passive:false});
 workspace.addEventListener('touchstart',start,{passive:true});
 workspace.addEventListener('touchmove',move,{passive:false});
 workspace.addEventListener('touchend',end);
 workspace.addEventListener('touchcancel',end);
 return()=>{
  document.removeEventListener('wheel',wheel,true);
  workspace.removeEventListener('touchstart',start);
  workspace.removeEventListener('touchmove',move);
  workspace.removeEventListener('touchend',end);
  workspace.removeEventListener('touchcancel',end);
 };
}
