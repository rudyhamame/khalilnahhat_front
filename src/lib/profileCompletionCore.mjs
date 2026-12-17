export const PROFILE_REQUIRED_FIELDS=Object.freeze(['firstName','lastName','email','phoneNumber']);
const text=value=>typeof value==='string'?value.trim():'';
export function validProfilePhone(value){
 const phone=text(value),digits=phone.replace(/\D/g,'');
 return /^[0-9+()\-.\s]{1,30}$/.test(phone)&&digits.length>=10&&digits.length<=15;
}
export function missingProfileFields(user={}){
 const missing=[];
 for(const key of ['firstName','lastName'])if(!text(user[key])||text(user[key]).length>60)missing.push(key);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(user.email)))missing.push('email');
 if(!validProfilePhone(user.phoneNumber))missing.push('phoneNumber');
 return missing;
}
export function requiresProfileCompletion(user){
 return Boolean(user&&!user.isAdmin&&(user.googleLinked||user.googleSubject)&&(user.profileCompletionRequired===true||missingProfileFields(user).length));
}
