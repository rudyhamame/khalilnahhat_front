import {useState} from 'react';
import './bookingNextAction.css';
export default function BookingNextAction({plan,onAction,renderAction,children,busy=false,ar=false}){
 const [running,setRunning]=useState(''),[error,setError]=useState('');
 if(!plan)return null;
 const run=async id=>{setRunning(id);setError('');try{await onAction?.(id);}catch(e){setError(e.message);}finally{setRunning('');}};
 return <div className="booking-next-action" aria-label={ar?'الإجراء التالي':'Next action'}>
  <div className="booking-next-action-label"><small>{ar?'الإجراء التالي':'Next action'}</small><strong>{plan.label}</strong></div>
  {children||plan.actions.map(action=>renderAction?.(action)??<button key={action.id} type="button" className={action.primary?'booking-next-primary':undefined} disabled={busy||Boolean(running)} onClick={()=>run(action.id)}>{running===action.id?(ar?'جارٍ التنفيذ…':'Working…'):action.label}</button>)}
  {error&&<span className="booking-next-action-error" role="alert">{error}</span>}
 </div>;
}
