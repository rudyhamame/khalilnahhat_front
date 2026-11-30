import {apiRequest} from './api';
import {openBookingConfirmation} from './bookingConfirmation';
// Export = one PDF of the whole booking (details, photos as pictures, and a list of every document and shared file). The browser's print window opens; choose "Save as PDF".
export function exportBooking(request,{token,admin=false,ar=false}={}){
 const latest=apiRequest(admin?'/service-requests/admin':'/service-requests/mine',{token}).then(payload=>{const item=payload.items?.find(item=>item.id===request.id);if(!item)throw new Error('Could not load the latest booking.');return item;});
 const refs=['photos','files'].flatMap(key=>(request.order?.references?.[key]||[]).map(item=>({name:item.name,comment:item.comment,bytes:item.size,source:key==='photos'?(ar?'صور الإلهام':'Inspiration photo'):(ar?'مستندات المناسبة':'Event document')})));
 const shared=(admin?apiRequest(`/admin/service-requests/${encodeURIComponent(request.id)}/files`,{token}):apiRequest('/documents/mine',{token}).then(r=>({items:r.items.filter(file=>file.requestId===request.id)})))
  .then(r=>r.items.map(file=>({name:file.name,bytes:file.bytes,source:ar?'ملف من إيكو':'Shared by Echo'}))).catch(()=>[]);
 if(!openBookingConfirmation(request,{ar,latestRequest:latest,files:shared.then(list=>[...refs,...list])})){void latest.catch(()=>{});throw new Error(ar?'حجب المتصفح النافذة. اسمح بالنوافذ المنبثقة وحاول مجدداً.':'Your browser blocked the new window. Allow pop-ups for this site and try again.');}
 return latest;
}
