import {useEffect,useRef} from 'react';
// Live input level of a MediaStream, so the voice preview shows the microphone really hears you.
export default function MicMeter({stream,label,revision}){
 const bar=useRef(null);
 useEffect(()=>{
  if(!stream)return;
  const context=new AudioContext(),analyser=context.createAnalyser(),data=new Uint8Array(256);let frame=0;
  analyser.fftSize=256;context.createMediaStreamSource(stream).connect(analyser);
  const tick=()=>{analyser.getByteTimeDomainData(data);let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v-128));bar.current?.style.setProperty('--level',Math.min(1,peak/64).toFixed(2));frame=requestAnimationFrame(tick);};tick();
  return()=>{cancelAnimationFrame(frame);context.close();};
 },[stream,revision]);
 return <span className="mic-meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={1}><i ref={bar}/></span>;
}
