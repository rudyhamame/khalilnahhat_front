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
  if(event.defaultPrevented||event.ctrlKey||!event.deltaX||Math.abs(event.deltaX)<=Math.abs(event.deltaY))return;
  if(!canScrollHorizontally(event.target,workspace,event.deltaX))event.preventDefault();
 };
 const start=event=>{touch=event.touches.length===1?{x:event.touches[0].clientX,lastX:event.touches[0].clientX,y:event.touches[0].clientY}:null;};
 const move=event=>{
  if(!touch||event.touches.length!==1||event.defaultPrevented)return;
  const dx=touch.x-event.touches[0].clientX,dy=touch.y-event.touches[0].clientY;
  const delta=touch.lastX-event.touches[0].clientX;touch.lastX=event.touches[0].clientX;
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>5&&!canScrollHorizontally(event.target,workspace,delta)&&event.cancelable)event.preventDefault();
 };
 const end=()=>{touch=null;};
 workspace.addEventListener('wheel',wheel,{passive:false});
 workspace.addEventListener('touchstart',start,{passive:true});
 workspace.addEventListener('touchmove',move,{passive:false});
 workspace.addEventListener('touchend',end);
 workspace.addEventListener('touchcancel',end);
 return()=>{
  workspace.removeEventListener('wheel',wheel);
  workspace.removeEventListener('touchstart',start);
  workspace.removeEventListener('touchmove',move);
  workspace.removeEventListener('touchend',end);
  workspace.removeEventListener('touchcancel',end);
 };
}
