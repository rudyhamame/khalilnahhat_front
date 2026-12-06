import {useEffect,useState} from 'react';
import {apiRequest} from '../lib/api';
import {formatDeploymentTime} from '../lib/deploymentTime';
import './deploymentFooter.css';
const empty={frontend:{status:'loading'},backend:{status:'loading'}};
export default function DeploymentFooter({token,ar=false}){
 const [deployments,setDeployments]=useState(empty);
 useEffect(()=>{
  let active=true,pending=false,controller;
  const refresh=async()=>{
   if(pending)return;pending=true;controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),15000);
   const results=await Promise.allSettled([
    fetch('/deployment-info.json?check='+Date.now(),{cache:'no-store',signal:controller.signal}).then(async response=>{if(response.status===404)return null;if(!response.ok)throw Error('Deployment information unavailable');if(!response.headers.get('content-type')?.includes('application/json'))return null;return response.json();}),
    token?apiRequest('/admin/deployment-info',{token,signal:controller.signal}).then(data=>data.backend).catch(error=>{if(error.status===404)return null;throw error;}):Promise.resolve(null),
   ]);
   clearTimeout(timeout);
   if(active)setDeployments(previous=>Object.fromEntries(['frontend','backend'].map((key,index)=>[key,results[index].status==='fulfilled'?{status:'ready',entry:results[index].value}:{status:'error',entry:previous[key].entry}])));
   pending=false;
  };
  refresh();const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);
  return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);controller?.abort();};
 },[token]);
 return <span className="admin-deployment-times" role="group" aria-label={ar?'آخر نشر ناجح':'Last successful deployments'}>{['frontend','backend'].map(key=>{
  const {entry,status}=deployments[key],formatted=formatDeploymentTime(entry?.deployedAt,ar),label=key==='frontend'?(ar?'الواجهة':'Frontend'):(ar?'الخادم':'Backend');
  return <span className="admin-deployment-time" key={key}><span>{label}:</span>{formatted?<time dateTime={entry.deployedAt} title={entry.revision?`${label} · ${entry.revision}`:label}>{formatted}</time>:<span>{status==='loading'?(ar?'جارٍ التحميل…':'Loading…'):status==='error'?(ar?'غير متاح':'Unavailable'):(ar?'لم يُسجّل بعد':'Not recorded yet')}</span>}</span>;
 })}</span>;
}
