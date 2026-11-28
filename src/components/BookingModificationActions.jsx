import {Upload,Undo2} from 'lucide-react';
import './bookingModificationActions.css';
export default function BookingModificationActions({modifications,ar=false}){
 const {count,busy,error,submit,discard}=modifications;
 if(!count)return null;
 return <div className="booking-modification-actions">
  <span className="booking-modification-count" role="status">{ar?`${count} تعديلات معلّقة`:`${count} pending ${count===1?'change':'changes'}`}</span>
  <button type="button" className="booking-modification-discard" disabled={busy} onClick={discard}><Undo2 size={14}/>{ar?'تجاهل':'Discard'}</button>
  <button type="button" className="booking-modification-submit" disabled={busy} onClick={submit}><Upload size={14}/>{busy?(ar?'جارٍ التحديث…':'Updating…'):(ar?'تحديث الحجز':'Update booking')}</button>
  {error&&<span className="booking-modification-error" role="alert">{error}</span>}
 </div>;
}
