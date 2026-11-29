// The ringtone: /sounds/ringtone.mp3 on repeat. If the file cannot play (missing or blocked), a phone-style two-tone ring is synthesised instead. Returns a function that stops it.
export function startRingtone(){
 const audio=new Audio('/sounds/ringtone.mp3');audio.loop=true;audio.volume=.8;
 let fallback=null,stopped=false;
 audio.play().catch(()=>{if(!stopped&&!fallback)fallback=synthRingtone();});
 return()=>{stopped=true;audio.pause();audio.currentTime=0;audio.src='';fallback?.();};
}
function synthRingtone(){
 const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return()=>{};
 let context,timer,stopped=false;
 try{context=new Context();}catch{return()=>{};}
 const beep=(at,frequency)=>{const osc=context.createOscillator(),gain=context.createGain();osc.type='sine';osc.frequency.value=frequency;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.18,at+.02);gain.gain.setValueAtTime(.18,at+.38);gain.gain.linearRampToValueAtTime(0,at+.42);osc.connect(gain).connect(context.destination);osc.start(at);osc.stop(at+.45);};
 const ring=()=>{if(stopped)return;if(context.state==='suspended')context.resume().catch(()=>{});const now=context.currentTime+.05;beep(now,440);beep(now,480);beep(now+.6,440);beep(now+.6,480);};
 ring();timer=setInterval(ring,3000);
 return()=>{stopped=true;clearInterval(timer);context.close().catch(()=>{});};
}
