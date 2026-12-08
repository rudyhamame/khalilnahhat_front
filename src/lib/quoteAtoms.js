import {fieldCode} from './eventPageModel.js';
import {rentalEquipmentCodes} from './numberedRentalCatalog.js';
import {isServiceOffering,serviceOfferingSections} from './serviceOfferings.js';

// Quote lines are priced data atoms, not "services": DJ and MC are atoms 03.01.01 / 03.01.02, every equipment item is 04.<category>.<item>
// (the same numbers as the Booking page and review). Anything else (an old category line such as `svc-sound`) has no atom and no code.
export function quoteAtomCode(line,catalog=[],equipment=[]){
 const id=line?.serviceId||'';
 if(id==='svc-dj')return fieldCode('music.djRequested');
 if(id==='svc-mc')return fieldCode('music.mcRequested');
 if(id==='svc-rental')return fieldCode('rental.requested');
 if(id.startsWith('svc-'))return serviceOfferingSections(catalog).find(section=>section.service.id===id.slice(4))?.atoms[0]?.code||'';
 return rentalEquipmentCodes(catalog,equipment).get(id)||'';
}
// Lines in contract order: DJ, MC, then equipment by code; lines without an atom last.
// Equipment categories (Sound Systems, Lighting...) are groupings, never quote lines: only DJ, MC and the general fallback are service lines.
export const isQuoteLine=(line,catalog=[])=>!String(line?.serviceId||'').startsWith('svc-')||['svc-dj','svc-mc','svc-rental','svc-general'].includes(line.serviceId)||catalog.some(row=>isServiceOffering(row)&&`svc-${row.id}`===line.serviceId)||line.category==='service'&&!['svc-sound','svc-lighting','svc-led','svc-video','svc-effects','svc-corporate'].includes(line.serviceId);
export const sortQuoteLines=(lines,catalog,equipment)=>lines.filter(line=>isQuoteLine(line,catalog)).map((line,index)=>({line,index,code:quoteAtomCode(line,catalog,equipment)})).sort((a,b)=>(a.code?0:1)-(b.code?0:1)||a.code.localeCompare(b.code)||a.index-b.index);

// A service line shows its name, never its id: the catalogue name ("DJ Khalil Nahhat"), else a readable fallback ("svc-dj" -> "DJ service").
export const quoteLineName=(line,catalog=[])=>{
 const id=line?.serviceId||'';
 if(!id.startsWith('svc-'))return line?.name||'';
 const key=id.slice(4),row=catalog.find(item=>item?.kind==='service'&&item.id===key);
 if(key==='rental')return 'Equipment Rental'; // a saved line may carry the name of an equipment category (every category maps to this service)
 return row?.name||({dj:'DJ service',mc:'MC hosting'})[key]||(line?.name&&line.name!==key?line.name:key.replaceAll('-',' ').replace(/^./,char=>char.toUpperCase()));
};
