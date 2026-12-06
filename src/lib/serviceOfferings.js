export const isServiceOffering=row=>row?.kind==='service'&&(['dj','mc','rental'].includes(row.id)||row.serviceType==='offering');
export const customServiceOfferings=catalog=>catalog.filter(row=>isServiceOffering(row)&&!['dj','mc','rental'].includes(row.id)&&row.isActive!==false);
export const serviceOfferingAtom=id=>id==='dj'?'music.djRequested':id==='mc'?'music.mcRequested':id==='rental'?'rental.requested':'music.additionalServices';
export function notifyServiceCatalogChanged(){
 window.dispatchEvent(new Event('echo:setup-catalog-changed'));
 try{localStorage.setItem('echo:catalog-revision',String(Date.now()));}catch{/* Same-tab updates still work without storage. */}
}
