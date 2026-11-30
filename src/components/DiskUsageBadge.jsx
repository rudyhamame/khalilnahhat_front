import {useEffect,useState} from 'react';
import {HardDrive} from 'lucide-react';
import {apiRequest} from '../lib/api';

const size=bytes=>{const units=['B','KB','MB','GB','TB'];let value=Number(bytes)||0,unit=0;while(value>=1024&&unit<units.length-1){value/=1024;unit+=1;}return `${value>=100||unit===0?Math.round(value):value.toFixed(1)} ${units[unit]}`;};

// Echo file/database storage, with the OVH filesystem shown separately.
export default function DiskUsageBadge({token}){
 const [usage,setUsage]=useState(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!token)return undefined;
  let alive=true;
  const load=()=>apiRequest('/admin/disk-usage',{token}).then(result=>{if(alive){setUsage(result);setFailed(false);}}).catch(()=>{if(alive)setFailed(true);});
  load();const timer=setInterval(()=>{if(!document.hidden)load();},5*60*1000);
  return()=>{alive=false;clearInterval(timer);};
 },[token]);
 if(!usage&&!failed)return null;
 if(!usage)return <span className="disk-badge is-unknown" title="Disk usage could not be read">Disk —</span>;
 const {filesystem:fs,app,quota}=usage,level=fs.percent>=90||quota?.percent>=100?'is-danger':fs.percent>=80||quota?.percent>=90?'is-warn':'';
 const database=usage.database,total=app.bytes+(database?.available?database.bytes:0);
 const incomplete=app.partial||!database?.available||!app.directories.some(item=>item.path==='/usage/frontend');
 const detail=[`Echo files and data: ${size(total)}${incomplete?' (partial count)':''}`,...(quota?.limitBytes?[`Echo limit: ${size(quota.limitBytes)} · ${quota.percent}% used · ${size(quota.remainingBytes)} remaining`,'Admin notifications at 90% and when the limit is reached.']:[]),`OVH app files: ${size(app.bytes)}`,...app.directories.map(item=>`  ${item.name}: ${size(item.bytes)}`),database?.available?`Database${database.external?' (external; not on OVH)':''}: ${size(database.bytes)} · ${database.documents.toLocaleString()} documents`:'Database: size unavailable',`OVH disk: ${size(fs.usedBytes)} used of ${size(fs.totalBytes)} · ${size(fs.freeBytes)} free (${fs.percent}%)`,`Measured ${new Date(usage.computedAt).toLocaleString()}`].join('\n');
 return <span className={`disk-badge ${level}`} title={detail} aria-label={`Echo files and data: ${size(total)}${incomplete?', partial count':''}; OVH disk is ${fs.percent}% full`}><HardDrive size={14} aria-hidden="true"/><b>{size(total)}{quota?.limitBytes?` / ${size(quota.limitBytes)}`:''}{incomplete?' +':''}</b><small>{quota?.limitBytes?`${quota.percent}% used`:`${fs.percent}% of ${size(fs.totalBytes)}`}</small></span>;
}
