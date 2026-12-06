import {useEffect,useRef} from 'react';
import {X} from 'lucide-react';
import BookingMeetingForm from '../components/BookingMeetingForm';
import './bookMeetingDialog.css';
// "Book a meeting": the booking's own meeting form (available times, method, phone) in a modal.
export default function BookMeetingDialog({request,token,ar,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{dialog.current?.showModal();},[]);
 return <dialog ref={dialog} className="book-meeting-dialog is-guided" dir={ar?'rtl':'ltr'} onClose={onClose} onClick={event=>{if(event.target===dialog.current)onClose();}} aria-label={ar?'حجز اجتماع':'Book a meeting'}>
  <button type="button" className="book-meeting-close" aria-label={ar?'إغلاق':'Close'} onClick={onClose}><X size={16}/></button>
  <BookingMeetingForm guided request={request} token={token} ar={ar}/>
 </dialog>;
}
