const KEY='echo-google-signup:v1';
export function readPendingGoogleSignup(storage=globalThis.sessionStorage,now=Date.now()){
 try{const value=JSON.parse(storage.getItem(KEY)||'null');return value&&/^[a-f0-9]{64}$/.test(value.signupToken)&&Number.isFinite(value.expiresAt)&&value.expiresAt>now&&value.profile?.email?value:null;}catch{return null;}
}
export function savePendingGoogleSignup(value,storage=globalThis.sessionStorage){try{storage.setItem(KEY,JSON.stringify(value));}catch{/* The current page can still complete the form. */}}
export function clearPendingGoogleSignup(storage=globalThis.sessionStorage){try{storage.removeItem(KEY);}catch{/* Optional storage. */}}
const EMAIL_KEY='echo-email-signup:v1';
export function readPendingEmailSignup(storage=globalThis.sessionStorage,now=Date.now()){
 try{const value=JSON.parse(storage.getItem(EMAIL_KEY)||'null');return value&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)&&Number.isFinite(value.expiresAt)&&value.expiresAt>now?value:null;}catch{return null;}
}
export function savePendingEmailSignup(value,storage=globalThis.sessionStorage){try{storage.setItem(EMAIL_KEY,JSON.stringify(value));}catch{/* The current page can still continue. */}}
export function clearPendingEmailSignup(storage=globalThis.sessionStorage){try{storage.removeItem(EMAIL_KEY);}catch{/* Optional storage. */}}
