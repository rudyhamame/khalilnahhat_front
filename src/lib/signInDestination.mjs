import {requiresProfileCompletion} from './profileCompletionCore.mjs';
export function signInDestination(user,returnPath,{resumeBooking=false}={}){
  if(requiresProfileCompletion(user))return '/complete-profile?next='+encodeURIComponent(signInDestination({...user,googleLinked:false,googleSubject:undefined,profileCompletionRequired:false},returnPath,{resumeBooking}));
  const local=typeof returnPath==='string'&&returnPath.startsWith('/')&&!returnPath.startsWith('//')&&!returnPath.includes('\\');
  if(local){
    const url=new URL(returnPath,'https://echo.invalid');
    if(url.pathname==='/booking/complete'||url.pathname==='/echo-ai'||['#event-order','#how-to-book','#echo-ai'].includes(url.hash)||url.searchParams.has('send')||url.pathname==='/login'&&url.searchParams.has('booking'))return resumeBooking?'/booking/complete':'/';
  }
  if(user?.isAdmin)return local?returnPath:'/';
  // Clients land on the main app; retain an explicitly requested homepage
  // section such as the live player or their booking draft.
  if(local){
    const url=new URL(returnPath,'https://echo.invalid');
    if(url.pathname==='/'||url.pathname==='/dashboard/room')return url.pathname+url.search+url.hash;
  }
  return '/';
}

export function profileCompletionReturn(search=''){
 const next=new URLSearchParams(search).get('next');
 if(!next||!next.startsWith('/')||next.startsWith('//')||(next.includes('\\')||Array.from(next).some(character=>character.charCodeAt(0)<32)))return '/';
 const url=new URL(next,'https://echo.invalid');
 if(url.origin!=='https://echo.invalid'||['/complete-profile','/login'].includes(url.pathname))return '/';
 return url.pathname+url.search+url.hash;
}
