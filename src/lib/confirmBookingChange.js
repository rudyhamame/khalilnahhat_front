import './confirmBookingChange.css';

let queue=Promise.resolve();
// Use the top layer so confirmation stays centered even inside a scaled workspace
// or above an existing detail editor. showModal also traps focus behind the prompt.
export function confirmBookingChange(message,{ar=false}={}){
 const ask=()=>new Promise(resolve=>{
  const previous=document.activeElement,dialog=document.createElement('dialog');
  const light=Boolean(previous?.closest('.aw-light')||document.querySelector('.admin-workspace.aw-light'));
  dialog.className=`booking-change-confirm${light?' is-light':''}`;
  dialog.dir=ar?'rtl':'ltr';dialog.setAttribute('role','alertdialog');
  dialog.setAttribute('aria-labelledby','booking-change-confirm-title');
  dialog.setAttribute('aria-describedby','booking-change-confirm-description');
  const title=document.createElement('h2');title.id='booking-change-confirm-title';title.textContent=ar?'تحديث الحجز؟':'Update booking?';
  const description=document.createElement('p');description.id='booking-change-confirm-description';description.textContent=ar?'سيُعاد الحجز للتحقق من التوفر مجدداً وسيتم سحب عرض السعر الحالي.':message;
  const actions=document.createElement('div');actions.className='booking-change-confirm-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=ar?'إلغاء':'Cancel';
  const confirm=document.createElement('button');confirm.type='button';confirm.className='booking-change-confirm-submit';confirm.textContent=ar?'تحديث الحجز':'Update booking';
  let finished=false;
  const finish=value=>{if(finished)return;finished=true;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus?.({preventScroll:true});resolve(value);};
  cancel.onclick=()=>finish(false);confirm.onclick=()=>finish(true);
  dialog.oncancel=event=>{event.preventDefault();finish(false);};
  dialog.onclose=()=>finish(false);
  dialog.onclick=event=>{if(event.target!==dialog)return;const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)finish(false);};
  actions.append(cancel,confirm);dialog.append(title,description,actions);document.body.append(dialog);
  dialog.showModal();cancel.focus({preventScroll:true});
 });
 const result=queue.then(ask);queue=result.catch(()=>{});return result;
}
