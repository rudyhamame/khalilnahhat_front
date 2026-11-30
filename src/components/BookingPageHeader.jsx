import {moveBookingTab} from '../lib/bookingTabNavigation';
import {useState} from 'react';
import {Download} from 'lucide-react';
import {bookingText} from '../lib/bookingUiText';

export default function BookingPageHeader({ar=false,value='details',onChange,idPrefix='booking',hasBooking=true,hasQuote=true,showDeposit=false,hasDeposit=false,detailsLabel,onExport,children}){
 const [exporting,setExporting]=useState(false),[failed,setFailed]=useState(false);
 const run=async()=>{setExporting(true);setFailed(false);try{await onExport();}catch{setFailed(true);}finally{setExporting(false);}};
 const tr=text=>bookingText(text,ar);
 return <header className="booking-page-heading"><div className="booking-page-tabs" role="tablist" aria-label={detailsLabel||tr('Booking details')} onKeyDown={event=>moveBookingTab(event,ar)}>
  {[['details',detailsLabel||tr('Booking details'),hasBooking],['quote',tr('Quote'),hasQuote],...(showDeposit?[['deposit',tr('Payments'),hasDeposit]]:[]),['files',tr('Shared files'),hasBooking]].map(([id,label,enabled])=><button key={id} type="button" role="tab" id={`${idPrefix}-${id}-tab`} aria-selected={value===id} aria-controls={enabled?`${idPrefix}-${id}-panel`:undefined} tabIndex={value===id?0:-1} disabled={!enabled} onClick={()=>onChange?.(id)}>{label}</button>)}
 </div><div className="booking-page-actions">{children}{onExport&&<button type="button" className="booking-page-export" disabled={!hasBooking||exporting} onClick={run} title={tr('Save this whole booking, with its photos and documents, to a file on this device')}><Download size={14} aria-hidden="true"/>{exporting?tr('Exporting…'):failed?tr('Export failed — retry'):tr('Download as PDF')}</button>}</div></header>;
}
