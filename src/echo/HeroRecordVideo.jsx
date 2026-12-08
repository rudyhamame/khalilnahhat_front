import {useEffect,useRef,useState} from 'react';
import {HERO_MEDIA_TIMEOUT_MS} from './heroHeadphoneFrames';
import './heroRecordVideo.css';
export default function HeroRecordVideo({playing=false,language=null,onReady}){
 const direction=language==='ar'?'ccw':'cw';
 const video=useRef(null),[failed,setFailed]=useState(false),[loaded,setLoaded]=useState(false),[posterReady,setPosterReady]=useState(false),[visible,setVisible]=useState(true);

 // Title room: the space between the title's edge and the record's edge (CSS px), so the title wraps exactly where it meets the record.
 useEffect(()=>{
  const record=video.current?.parentElement,root=record?.closest('.hero-introduction');if(!root)return;
  const measure=()=>{
   const title=root.querySelector('.echo-hero-title');if(!title||!record.offsetWidth)return;
   const r=record.getBoundingClientRect(),t=title.getBoundingClientRect(),k=parseFloat(getComputedStyle(document.documentElement).zoom)||1,rtl=getComputedStyle(root).direction==='rtl';
   const d=`${Math.round(r.width/k)}px`,moved=root.style.getPropertyValue('--rec-d')!==d;
   root.style.setProperty('--rec-d',d); // the record's real on-screen diameter: the backdrop glows and the right-edge offset are sized from it
   if(moved)requestAnimationFrame(measure); // --rec-d moves the record (tablet/desktop landscape): measure again from its new position
   else {
   const room=((rtl?t.right-r.right:r.left-t.left)/k)-20;
   if(room>120)root.style.setProperty('--title-room',`${Math.floor(room)}px`);
   }
  };
  measure();const observer=new ResizeObserver(measure);observer.observe(root);observer.observe(record);
  addEventListener('resize',measure);root.addEventListener('animationend',measure);const timer=setTimeout(measure,1200);
  return()=>{observer.disconnect();removeEventListener('resize',measure);root.removeEventListener('animationend',measure);clearTimeout(timer);};
 },[language]);
 // The small poster is enough to show the greeting. Some mobile browsers do
 // not preload video frames until playback, and a stalled request emits no error.
 useEffect(()=>{onReady?.(loaded||posterReady||failed);},[loaded,posterReady,failed,onReady]);
 useEffect(()=>{
  if(loaded||posterReady||failed)return;
  const timer=setTimeout(()=>setFailed(true),HERO_MEDIA_TIMEOUT_MS);
  return()=>clearTimeout(timer);
 },[loaded,posterReady,failed,language]);
 useEffect(()=>{const element=video.current;if(!element)return;const observer=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting));observer.observe(element);return()=>observer.disconnect();},[language]);
 useEffect(()=>{
  const element=video.current;if(!element)return;let current=true;
  if(playing&&visible&&!document.hidden)void element.play().catch(()=>{if(current)setFailed(true);});else element.pause();
  const hidden=()=>{if(document.hidden)element.pause();else if(playing&&visible)void element.play().catch(()=>{});};document.addEventListener('visibilitychange',hidden);
  return()=>{current=false;element.pause();document.removeEventListener('visibilitychange',hidden);};
 },[playing,visible,language]);
 useEffect(()=>{setFailed(false);setLoaded(false);if(video.current)video.current.currentTime=0;},[language]);
 return <div className="hero-record-video" aria-hidden="true" data-loaded={loaded||failed} data-playing={playing} data-direction={direction}>
  <video key={direction} ref={video} muted playsInline loop preload="auto" poster="/echo/hero-record-video/poster.webp" onLoadedData={()=>{setLoaded(true);setFailed(false);}} onError={()=>setFailed(true)}>
   <source src={`/echo/hero-record-video/record-${direction}-alpha.webm`} type="video/webm"/>
   <source src={`/echo/hero-record-video/record-${direction}.mp4`} type="video/mp4"/>
  </video>
  {(!loaded||failed)&&<img src="/echo/hero-record-video/poster.webp" alt="" fetchPriority="high" onLoad={()=>setPosterReady(true)} onError={()=>setFailed(true)}/>}
 </div>;
}
