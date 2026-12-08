// Wait for the actual atom, including lazy sections and saved-draft loading.
// A section hash must never win the race against a more specific field link.
export function revealBookingField({field,hash='',root=document,timeout=15000}={}){
 let stopped=false,openedEquipment=false,highlight=null,marker=null,clearHighlight,settleUntil=0,lastTop=0;
 const started=Date.now(),item=field?.startsWith('equipment:')?field.split(':').at(-1):null;
 const visible=node=>Boolean(node?.getClientRects().length)&&getComputedStyle(node).visibility!=='hidden';
 const focusable=node=>visible(node)&&!node.matches(':disabled')&&!node.closest('[inert]');
 const reveal=target=>{
  const controls=[...(target.matches('input,textarea,select,button,a[href],[tabindex]')?[target]:[]),...target.querySelectorAll('input:not([type=hidden]),textarea,select,button,a[href],[tabindex]')];
  const available=controls.filter(focusable);
  const primary=target.querySelector('[data-booking-focus]');
  if(primary&&!focusable(primary))return false;
  if(field&&!controls.length)return false;
  if(controls.length&&!available.length)return false;
  const focus=primary||available.find(node=>node.matches('input:checked,[aria-pressed=true],[aria-selected=true]'))||available.find(node=>node.matches('input:not([type=file]),textarea,select'))||available[0]||target;
  target.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  if(focus===target&&!controls.length&&!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
  focus.focus({preventScroll:true});
  highlight=target;marker=primary||(item?focus:target);
  const radius=getComputedStyle(marker).borderRadius;
  marker.style.setProperty('--booking-target-radius',parseFloat(radius)>0?radius:'14px');
  marker.classList.add('booking-field-target');
  const marked=marker;
  clearHighlight=setTimeout(()=>{marked.classList.remove('booking-field-target');marked.style.removeProperty('--booking-target-radius');},5500);
  lastTop=target.getBoundingClientRect().top;settleUntil=Date.now()+5000;
  return true;
 };
 const stop=()=>{stopped=true;clearInterval(timer);for(const type of ['pointerdown','wheel','touchstart','keydown'])window.removeEventListener(type,stop,true);};
 const attempt=()=>{
  if(stopped)return;
  if(highlight?.isConnected){
   // Lazy images, fonts and widgets above the atom can expand after the first
   // scroll. Follow those shifts briefly, until the client takes control.
   if(Date.now()>=settleUntil){stop();return;}
   if(Math.abs(highlight.getBoundingClientRect().top-lastTop)>4){highlight.scrollIntoView({block:'center',inline:'center',behavior:'instant'});lastTop=highlight.getBoundingClientRect().top;}
   return;
  }
  if(highlight){highlight=null;marker?.classList.remove('booking-field-target');marker?.style.removeProperty('--booking-target-radius');marker=null;clearTimeout(clearHighlight);}
  let target;
  if(item){
   target=[...root.querySelectorAll('[data-equipment-editor]')].find(node=>node.dataset.equipmentEditor===item&&visible(node));
   if(!target){
    const card=[...root.querySelectorAll('[data-equipment-id],[data-equipment-item]')].find(node=>(node.dataset.equipmentId||node.dataset.equipmentItem)===item&&focusable(node));
    if(card&&!openedEquipment){openedEquipment=true;card.scrollIntoView({block:'center',inline:'center',behavior:'instant'});card.click();}
   }
  }else if(field){
   target=[...root.querySelectorAll('[data-booking-field]')].find(node=>node.dataset.bookingField===field&&visible(node))
    ||[...root.querySelectorAll('[data-field]')].find(node=>node.dataset.field===field&&!node.matches('a')&&!node.closest('.ea-review,.bdr,.echo-map-values')&&visible(node));
  }else if(hash){target=root.getElementById?.(hash.replace(/^#/,''));}
  if(target&&visible(target))reveal(target);
  if(!highlight&&Date.now()-started>=timeout)stop();
 };
 const timer=setInterval(attempt,100);
 for(const type of ['pointerdown','wheel','touchstart','keydown'])window.addEventListener(type,stop,{capture:true,passive:true});
 attempt();
 return()=>{stop();clearTimeout(clearHighlight);marker?.classList.remove('booking-field-target');marker?.style.removeProperty('--booking-target-radius');};
}
