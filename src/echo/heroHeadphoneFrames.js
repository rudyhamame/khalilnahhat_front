import {cloudAsset} from '../lib/cloudAsset';

export const HERO_HEADPHONE_FRAMES=Array.from({length:8},(_,index)=>cloudAsset(`/echo/headphone-charcoal-v1/pose-${String(index).padStart(2,'0')}.webp`));
export const HERO_MEDIA_TIMEOUT_MS=8000;
let preparation;
// Retain decoded Image objects as well as the browser's network cache.
const decodedImages=[],decodedReady=[];
export function prepareHeroHeadphoneFrames({retry=false}={}){
 if(typeof Image==='undefined')return Promise.resolve([]);
 if(retry)preparation=null;
 if(!preparation)preparation=Promise.all(HERO_HEADPHONE_FRAMES.map((src,index)=>new Promise(resolve=>{
  if(decodedReady[index])return resolve(true);
  let settled=false;
  const finish=ready=>{if(settled)return;settled=true;clearTimeout(timer);resolve(ready);};
  const timer=setTimeout(()=>finish(false),HERO_MEDIA_TIMEOUT_MS);
  const image=new Image();decodedImages[index]=image;
  image.decoding='async';image.fetchPriority='high';
  image.onload=()=>Promise.resolve(typeof image.decode==='function'?image.decode():undefined).then(()=>{decodedReady[index]=true;finish(true);},()=>finish(false));
  image.onerror=()=>finish(false);image.src=src;
 })));
 return preparation;
}
