import {useEffect,useState} from 'react';
import {HardDrive} from 'lucide-react';
import {apiRequest} from '../lib/api';

const size=bytes=>{const units=['B','KB','MB','GB','TB'];let value=Number(bytes)||0,unit=0;while(value>=1024&&unit<units.length-1){value/=1024;unit+=1;}return `${value>=100||unit===0?Math.round(value):value.toFixed(1)} ${units[unit]}`;};

// Admin top bar: the disk space the Echo app uses on the OVH server, with how full the disk is.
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
 const {filesystem:fs,app}=usage,level=fs.percent>=90?'is-danger':fs.percent>=80?'is-warn':'';
 const detail=[`Echo app: ${size(app.bytes)}${app.partial?' (partial count)':''}`,...app.directories.map(item=>`  ${item.name}: ${size(item.bytes)}`),`Disk: ${size(fs.usedBytes)} used of ${size(fs.totalBytes)} · ${size(fs.freeBytes)} free (${fs.percent}%)`,`Measured ${new Date(usage.computedAt).toLocaleString()}`].join('\n');
 return <span className={`disk-badge ${level}`} title={detail} aria-label={`Echo app uses ${size(app.bytes)} of the server disk; the disk is ${fs.percent}% full`}><HardDrive size={14} aria-hidden="true"/><b>{size(app.bytes)}</b><small>{fs.percent}% of {size(fs.totalBytes)}</small></span>;
}
