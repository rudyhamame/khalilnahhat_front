import {useState} from 'react';
import {Download,LoaderCircle,Trash2} from 'lucide-react';
import {confirmDeletion} from '../lib/confirmDeletion';
import {exportBooking} from '../lib/exportBooking';

export default function ClientBookingHeaderActions({request,token,onDelete,onDeleted=()=>window.location.assign('/dashboard/bookings')}){
 const [deleting,setDeleting]=useState(false),[exporting,setExporting]=useState(false),[error,setError]=useState('');
 if(!request)return null;
 const remove=async()=>{
  if(!await confirmDeletion(`Delete booking ${request.requestNumber||request.id} permanently?`,{title:'Delete booking?',confirmLabel:'Delete booking'}))return;
  setDeleting(true);setError('');
  try{const result=await onDelete(request.id,'client-delete',{confirmation:'DELETE'});if(result?.deleted)onDeleted();else throw new Error('The booking could not be deleted. Please try again.');}
  catch(failure){setError(failure.message||'Could not delete this booking.');setDeleting(false);}
 };
 const download=async()=>{setExporting(true);setError('');try{await exportBooking(request,{token});}catch(failure){setError(failure.message||'Could not export this booking.');}finally{setExporting(false);}};
 return <div className="client-booking-header-actions" aria-label="Booking actions">
  <button type="button" className="client-booking-delete" aria-label={deleting?'Deleting booking…':'Delete booking'} title="Delete booking" aria-busy={deleting} disabled={deleting||exporting} onClick={remove}>{deleting?<LoaderCircle size={16} aria-hidden="true" className="is-spinning"/>:<Trash2 size={16} aria-hidden="true"/>}</button>
  <button type="button" className="client-booking-pdf" aria-label="Save as PDF" title="Save as PDF" disabled={deleting||exporting} onClick={download}>{exporting?<LoaderCircle size={16} aria-hidden="true" className="is-spinning"/>:<Download size={16} aria-hidden="true"/>}</button>
  {error&&<p className="client-booking-action-error" role="alert">{error}</p>}
 </div>;
}
