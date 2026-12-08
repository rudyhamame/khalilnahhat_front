// Wait for the actual atom, including lazy sections and saved-draft loading.
// A section hash must never win the race against a more specific field link.
export function revealBookingField({field,hash='',root=document,timeout=15000}={}){
 let stopped=false,openedEquipment=false,highlight=null,clearHighlight;
 const started=Date.now(),item=field?.startsWith('equipment:')?field.split(':').at(-1):null;
 const visible=node=>Boolean(node?.getClientRects().length)&&getComputedStyle(node).visibility!=='hidden';
 const focusable=node=>visible(node)&&!node.disabled&&!node.closest('[inert]');
 const reveal=target=>{
  const controls=[...(target.matches('input,textarea,select,button,a[href],[tabindex]')?[target]:[]),...target.querySelectorAll('input:not([type=hidden]),textarea,select,button,a[href],[tabindex]')];
  const available=controls.filter(focusable);
  if(controls.length&&!available.length)return false;
  const focus=available.find(node=>node.matches('input:checked,[aria-pressed=true],[aria-selected=true]'))||available.find(node=>node.matches('input:not([type=file]),textarea,select'))||available[0]||target;
  target.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  if(focus===target&&!controls.length&&!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
  focus.focus({preventScroll:true});
  target.classList.add('booking-field-target');highlight=target;
  clearHighlight=setTimeout(()=>target.classList.remove('booking-field-target'),3000);
  return true;
 };
 const attempt=()=>{
  if(stopped)return;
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
  if(target&&visible(target)&&reveal(target)||Date.now()-started>=timeout){clearInterval(timer);stopped=true;}
 };
 const timer=setInterval(attempt,100);attempt();
 return()=>{stopped=true;clearInterval(timer);clearTimeout(clearHighlight);highlight?.classList.remove('booking-field-target');};
}
