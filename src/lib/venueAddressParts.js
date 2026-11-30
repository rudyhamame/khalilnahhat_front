import {cleanAddressText} from './venueAddressFormat.js';
const key=value=>cleanAddressText(value).toLocaleLowerCase().replace(/[’‘]/gu,"'");
// Splits a place result ("CN Tower, 301 Front St W, Toronto, ON M5V 2T6, Canada") into the parts the Event form needs.
export function venueAddressParts(item={}){
 const name=String(item.name||'').trim(),raw=cleanAddressText(item.address);let city=String(item.city||'').trim();
 const suppliedCountry=String(item.countryName||item.country||'').trim();
 const country=/^(CA|Canada)$/i.test(suppliedCountry)?'Canada':suppliedCountry||(/(^|,)\s*Canada\s*$/i.test(raw)?'Canada':'');
 const postal=cleanAddressText(item.postalCode||item.postal||'')||(raw.match(/[A-Z]\d[A-Z]\s?\d[A-Z]\d/i)||[''])[0];
 let parts=raw.split(',').map(part=>part.trim()).filter(Boolean).filter(part=>!country||key(part)!==key(country));
 if(parts[0]&&key(parts[0])===key(name))parts.shift();
 parts=parts.map(part=>postal?part.replace(postal,'').trim():part).filter(Boolean);
 const provinceHit=parts.find(part=>/^(ON|Ontario)$/i.test(part)),province=provinceHit?'ON':'';
 if(!city&&provinceHit){const at=parts.indexOf(provinceHit);if(at>0)city=parts[at-1];}
 const street=parts.filter(part=>part!==provinceHit&&part.toLowerCase()!==city.toLowerCase()).join(', ');
 return {name,street,city,province,postalCode:postal,country,cityProvince:[city,province].filter(Boolean).join(', '),postalCountry:[postal,country].filter(Boolean).join(', ')};
}
