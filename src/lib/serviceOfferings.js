import {contract} from './eventOrderCore.mjs';
export const isServiceOffering=row=>row?.kind==='service'&&(['dj','mc','rental'].includes(row.id)||row.serviceType==='offering');
export const customServiceOfferings=catalog=>catalog.filter(row=>isServiceOffering(row)&&!['dj','mc','rental'].includes(row.id)&&row.isActive!==false);
export const serviceOfferingAtom=id=>id==='dj'?'music.djRequested':id==='mc'?'music.mcRequested':id==='rental'?'rental.requested':`music.serviceChoices.${id}.requested`;
export function notifyServiceCatalogChanged(){
 window.dispatchEvent(new Event('echo:setup-catalog-changed'));
 try{localStorage.setItem('echo:catalog-revision',String(Date.now()));}catch{/* Same-tab updates still work without storage. */}
}

export function serviceOfferingSections(catalog){
 const services=customServiceOfferings(catalog).sort((a,b)=>(a.bookingSection??1e6)-(b.bookingSection??1e6)||(a.sortOrder??0)-(b.sortOrder??0)||a.id.localeCompare(b.id));
 return services.map((service,index)=>{const code=`03.${String(service.bookingSection||(contract.serviceOfferings?.firstSection||4)+index).padStart(2,'0')}`,key=serviceOfferingAtom(service.id);return {code,title:service.name,titleAr:service.nameAr||service.name,service,atoms:[{key,code:code+'.01',name:service.name,short:service.name,shortAr:service.nameAr||service.name,type:'boolean',required:false,aiEditable:false,input:{'data-booking-field':key,'data-booking-atom':key},choices:[]},...(service.hasBookingDetails?[{key:`music.serviceChoices.${service.id}.details`,code:code+'.02',name:`${service.name} details`,shortAr:`تفاصيل ${service.nameAr||service.name}`,type:'textarea',maxLength:3000,gate:key,required:false,aiEditable:false,input:{maxLength:3000},choices:[]}]:[])]};});
}
