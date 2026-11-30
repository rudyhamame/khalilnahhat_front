// Wait for the action result and navigation state to render before focusing the
// newest timeline entry. A failed action never calls this navigation helper.
export function revealBookingStatus(scope){
 if(typeof window==='undefined')return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const status=document.querySelector(`${scope} .booking-status-band`);
  if(!status)return;
  status.scrollTo?.({top:0,behavior:'instant'});
  status.setAttribute('tabindex','-1');status.focus({preventScroll:true});
  const first=status.querySelector('ol>li');
  first?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
 }));
}
