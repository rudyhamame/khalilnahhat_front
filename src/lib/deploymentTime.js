export function formatDeploymentTime(value,ar=false){
 if(typeof value!=='string'||!value)return null;
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return null;
 return new Intl.DateTimeFormat(ar?'ar-CA':'en-CA',{timeZone:'America/New_York',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(date);
}
