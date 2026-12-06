export function adminUndoStage(key,request={}){
 if(key.startsWith('admin_undo-'))return request.bookingStatus||request.journey?.clientStatus;
 if(/^(available|unavailable)(-|$)/.test(key))return 'available';
 if(/^meeting_completed(-|$)/.test(key))return 'meeting_completed';
 if(/^quote_(ready|modified)(-|$)/.test(key))return 'quote_ready';
 if(/^quote_accepted(-|$)/.test(key))return 'quote_accepted';
 if(/^deposit_sent(-|$)/.test(key))return 'deposit_sent';
 if(/^(offer-|reply-|declined-offer)/.test(key))return 'negotiation';
 if(['deposit_paid','booked','paid_in_full'].includes(key))return key;
 if(['withdrawn','team_declined'].includes(key))return 'cancelled';
 if(key==='quote_expired')return 'expired';
 return null;
}
