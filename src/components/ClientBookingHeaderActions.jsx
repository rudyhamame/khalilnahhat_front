import {bookingWorkflowState} from '../lib/clientBookingJourney';
import {useState} from 'react';
import {Download,LoaderCircle,Trash2} from 'lucide-react';
import {exportBooking} from '../lib/exportBooking';

export default function ClientBookingHeaderActions({request,token,onDelete}){
 const [deleting,setDeleting]=useState(false),[exporting,setExporting]=useState(false),[error,setError]=useState('');
 if(!request)return null;
 const remove=async()=>{
  if(!window.confirm('Withdraw this booking? This closes the request. Only an administrator can revive it afterwards.'))return;
  setDeleting(true);setError('');
  try{await onDelete(request.id,'decline',{});}
  catch(failure){setError(failure.message||'Could not withdraw this booking.');}
  finally{setDeleting(false);}
 };
 const download=async()=>{setExporting(true);setError('');try{await exportBooking(request,{token});}catch(failure){setError(failure.message||'Could not export this booking.');}finally{setExporting(false);}};
 return <div className="client-booking-header-actions" aria-label="Booking actions">
  {bookingWorkflowState(request).clientCancellable&&<button type="button" className="client-booking-delete" title="Withdraw booking" aria-busy={deleting} disabled={deleting||exporting} onClick={remove}>{deleting?<LoaderCircle size={16} aria-hidden="true" className="is-spinning"/>:<Trash2 size={16} aria-hidden="true"/>}<span>Withdraw booking</span></button>}
  <button type="button" className="client-booking-pdf" title="Download as PDF" disabled={deleting||exporting} onClick={download}>{exporting?<LoaderCircle size={16} aria-hidden="true" className="is-spinning"/>:<Download size={16} aria-hidden="true"/>}<span>Download as PDF</span></button>
  {error&&<p className="client-booking-action-error" role="alert">{error}</p>}
 </div>;
}
