export function signInDestination(user,returnPath,{resumeBooking=false}={}){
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
