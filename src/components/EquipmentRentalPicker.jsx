import {confirmBookingChange} from '../lib/confirmBookingChange';
import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Plus,Minus,Speaker} from 'lucide-react';
import './equipmentRentalPicker.css';

// Both booking workspaces use the same catalog, saved selection and save action.
export default function EquipmentRentalPicker({line,equipment,order,edit,saving=false,ar=false}){
 const rail=useRef(null),cards=useRef(new Map()),lock=useRef(false),scrollTarget=useRef(null);
 const [active,setActive]=useState(line.items[0]?.equipmentId),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const drag=useRef(null),suppressClick=useRef(false);
 useEffect(()=>{
  const track=rail.current;
  const wheel=event=>{
   if(event.ctrlKey||track.scrollWidth<=track.clientWidth)return;
   scrollTarget.current=null;
   if(event.defaultPrevented)return;
   const delta=(Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY)*(event.deltaMode===1?20:event.deltaMode===2?track.clientWidth:1);
   const before=track.scrollLeft;track.scrollLeft+=delta;
   if(track.scrollLeft!==before)event.preventDefault();
  };
  track.addEventListener('wheel',wheel,{passive:false});return()=>track.removeEventListener('wheel',wheel);
 },[]);
 const startDrag=event=>{if(event.pointerType!=='mouse'||event.button!==0)return;suppressClick.current=false;drag.current={x:event.clientX,left:event.currentTarget.scrollLeft,moved:false};};
 const moveDrag=event=>{
  const state=drag.current;if(!state)return;
  const delta=event.clientX-state.x;
  if(!state.moved&&Math.abs(delta)>5){state.moved=true;scrollTarget.current=null;suppressClick.current=true;event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.style.scrollSnapType='none';event.currentTarget.dataset.dragging='true';}
  if(state.moved){event.preventDefault();event.currentTarget.scrollLeft=state.left-delta;}
 };
 const endDrag=event=>{drag.current=null;event.currentTarget.style.scrollSnapType='';delete event.currentTarget.dataset.dragging;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);};
 const tr=(en,arabic)=>ar?arabic:en;
 const select=id=>{
  if(scrollTarget.current===id)return;
  scrollTarget.current=id;
  setActive(id);
  const node=cards.current.get(id),track=rail.current;
  if(node&&track){const a=node.getBoundingClientRect(),b=track.getBoundingClientRect();track.scrollTo({left:Math.max(0,Math.min(track.scrollWidth-track.clientWidth,track.scrollLeft+a.left-b.left-(b.width-a.width)/2)),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 };
 const step=direction=>{const index=line.items.findIndex(item=>item.equipmentId===active);select(line.items[Math.max(0,Math.min(line.items.length-1,index+direction))].equipmentId);};
 const save=async(item,quantity)=>{
  if(!edit||saving||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  const next=(order.equipment||[]).filter(row=>row.id!==item.id);
  if(quantity>0)next.push({id:item.id,name:item.name,quantity});
  try{try{await edit.onSave('equipment',next,false);}catch(e){if(e.payload?.code==='RESET_REQUIRED'){if(await confirmBookingChange(e.message,{ar}))await edit.onSave('equipment',next,true);}else throw e;}}
  catch(e){setError(e.message||tr('Could not save equipment. Please try again.','تعذر حفظ المعدات. حاول مجدداً.'));}
  finally{lock.current=false;setBusy(false);}
 };
 const activeIndex=line.items.findIndex(item=>item.equipmentId===active);
 return <div className="rental-picker" aria-label={line.label} aria-busy={busy||saving}>
  <div className="rental-picker-heading"><strong>{line.label}</strong><span><button type="button" aria-label={tr('Previous equipment','المعدة السابقة')} disabled={activeIndex<=0} onClick={()=>step(-1)}><ChevronLeft size={16}/></button><button type="button" aria-label={tr('Next equipment','المعدة التالية')} disabled={activeIndex>=line.items.length-1} onClick={()=>step(1)}><ChevronRight size={16}/></button></span></div>
  <div className="rental-picker-rail" data-horizontal-wheel="" ref={rail} onTouchMove={()=>{scrollTarget.current=null;}} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onClickCapture={event=>{if(suppressClick.current){event.preventDefault();event.stopPropagation();suppressClick.current=false;}}} onDragStart={event=>event.preventDefault()} role="region" aria-label={tr('Browse equipment','تصفح المعدات')} tabIndex={0}>
   {line.items.map(row=>{
    const item=equipment.find(item=>item.id===row.equipmentId),id=row.equipmentId;
    const quantity=order.equipment?.find(item=>item.id===id)?.quantity||0,min=item?.minQuantity||1;
    const max=item?.availabilityStatus==='unavailable'?0:Number.isFinite(item?.availableQuantity)?item.availableQuantity:10000;
    return <article className="rental-picker-card" key={id} dir={ar?'rtl':'ltr'} data-active={active===id} ref={node=>node?cards.current.set(id,node):cards.current.delete(id)} onFocus={()=>setActive(id)}>
     <button type="button" className="rental-picker-preview" onClick={()=>select(id)} aria-label={`${tr('View','عرض')} ${row.label}`} aria-pressed={active===id}>
      {item?.imageUrl?<img src={item.imageUrl} alt="" loading="lazy" onError={event=>{event.currentTarget.style.visibility='hidden';}}/>:<Speaker size={40} strokeWidth={1}/>}
      {quantity>0&&<span className="rental-picker-quantity" title={`${quantity} ${tr('selected','محدد')}`} aria-label={`${tr('Selected quantity','الكمية المحددة')}: ${quantity}`}>× {quantity}</span>}
     </button>
     <div className="rental-picker-info"><strong>{row.label}</strong><small>{tr('In stock','المتوفر')}: {row.stock}</small></div>
     {edit&&item?<div className="rental-picker-actions">{quantity>0?<><button type="button" disabled={busy||saving} aria-label={`${tr('Remove one','إزالة واحد')} ${row.label}`} onClick={()=>save(item,quantity<=min?0:quantity-1)}><Minus size={15}/></button><output aria-label={tr('Quantity','الكمية')}>{quantity}</output><button type="button" disabled={busy||saving||quantity>=max} aria-label={`${tr('Add one','إضافة واحد')} ${row.label}`} onClick={()=>save(item,quantity+1)}><Plus size={15}/></button></>:<button className="rental-picker-add" type="button" disabled={busy||saving||max<min} onClick={()=>save(item,min)}><Plus size={14}/>{max<min?tr('Unavailable','غير متوفر'):tr('Add to rental','إضافة للإيجار')}</button>}</div>:null}
    </article>;
   })}
  </div>
  {error&&<p className="rental-picker-error" role="alert">{error}</p>}
  <table className="ea-equipment-table"><thead><tr><th scope="col">{tr('Equipment','المعدات')}</th><th scope="col">{tr('Qty','الكمية')}</th><th scope="col">{tr('In stock','المتوفر')}</th></tr></thead><tbody>{line.items.map(item=><tr key={item.key} data-field={item.key} data-empty={item.empty?'':undefined} data-active={active===item.equipmentId} onClick={()=>select(item.equipmentId)}><td><button type="button" className="rental-picker-row" onClick={event=>{event.stopPropagation();select(item.equipmentId);}} aria-pressed={active===item.equipmentId}>{item.code&&<i className="ea-atom-code">{item.code}</i>}{item.label}</button></td><td>{item.value}</td><td>{item.stock}</td></tr>)}</tbody></table>
 </div>;
}
