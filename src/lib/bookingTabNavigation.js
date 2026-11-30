// Arrow/Home/End navigation skips unavailable tabs and keeps the selected tab visible.
export function moveBookingTab(event,rtl=false){
 const buttons=Array.from(event.currentTarget.querySelectorAll('[role="tab"]:not(:disabled)'));
 const index=buttons.indexOf(event.target);if(index<0)return;
 const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:event.key==='ArrowRight'?(index+(rtl?-1:1)+buttons.length)%buttons.length:event.key==='ArrowLeft'?(index+(rtl?1:-1)+buttons.length)%buttons.length:null;
 if(next===null)return;
 event.preventDefault();buttons[next].focus();buttons[next].click();
 buttons[next].scrollIntoView?.({block:'nearest',inline:'nearest'});
}
