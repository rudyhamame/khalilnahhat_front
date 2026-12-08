import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Square,RotateCcw,RotateCw,ChevronsDown} from 'lucide-react';
import {keepLanguageChooserOpen} from './languageChooser';
import arabicNarration from './data/heroIntroduction.ar.json';
import englishNarration from './data/heroIntroduction.en.json';
import {createLiveAudioFocus} from '../lib/liveAudioFocus';
import {archivePlayerCommand,subscribeArchivePlayerState} from '../lib/archivePlayerBridge';
import './greetingFont.css';
import './heroIntroductionAudio.css';
import {HERO_EQUIPMENT_TIMELINE} from './heroEquipmentCues';
import {HEADER_INTRO_LANGUAGE_KEY} from './i18n';
// The visitor's explicit language choice is remembered in this browser, so a refresh does not ask again.
const LANGUAGE_CHOSEN_KEY='echo-lang-chosen';
const rememberedLanguage=()=>{try{const value=localStorage.getItem(LANGUAGE_CHOSEN_KEY);return value==='ar'||value==='en'?value:null;}catch{return null;}};
const rememberLanguage=value=>{try{if(value)localStorage.setItem(LANGUAGE_CHOSEN_KEY,value);else localStorage.removeItem(LANGUAGE_CHOSEN_KEY);}catch{/* Storage unavailable */}};

const introClock=seconds=>{const total=Math.max(0,Math.floor(Number(seconds)||0));return `${Math.floor(total/60)}:${String(total%60).padStart(2,'0')}`;};
function wordAt(narration,time){
 let low=0,high=narration.words.length;
 while(low<high){const mid=(low+high)>>1;if(narration.words[mid].start<=time)low=mid+1;else high=mid;}
 return Math.max(0,low-1);
}

function FullscreenLanguageChooser({onChoose}) {
 const dialog=useRef(null);
 useLayoutEffect(()=>keepLanguageChooserOpen(dialog.current),[]);
 return createPortal(<dialog ref={dialog} className="hero-language-modal" aria-label="Choose your language / اختار لغتك" onCancel={event=>event.preventDefault()}>
  <div className="hero-language-modal-content">
   <div className="hero-language-modal-logos" aria-label="DJ Khalil Nahhat — Echo Event Entertainment">
    <img src="https://vps-ba7fb4cb.vps.ovh.ca/khalil-media/public/4d6b309c7296a62e1cbe11f2afcab98a3f5369bc503e7bba3ada20117d761b08.svg" alt="DJ Khalil Nahhat" width="240" height="90"/>
    <img src="/echo/echo-event-entertainment-white-original.png" alt="Echo Event Entertainment" width="1392" height="1130"/>
   </div>
   <div className="hero-language-entry" role="group" aria-label="Choose your introduction language / اختار لغة المقدّمة" dir="ltr">
    <button type="button" lang="en" onClick={()=>onChoose('en')}><span className="hero-language-entry-title">Echo</span><span className="hero-language-entry-subtitle">in English</span></button>
    <button type="button" lang="ar" dir="rtl" onClick={()=>onChoose('ar')}><span className="hero-language-entry-title">إيكو</span><span className="hero-language-entry-subtitle">بالعربية</span></button>
   </div>
  </div>
 </dialog>,document.body);
}

export default function HeroIntroductionAudio({lang,onSkip,onBegin,animationComplete=0,onTransportState,onLanguageSelect,onLanguageReset,onStop,animationReady=true,animationFailed=false,onAnimationRetry}){
 const animationSettled=animationReady||animationFailed;
 const [headerIntroLanguage]=useState(()=>{try{const value=sessionStorage.getItem(HEADER_INTRO_LANGUAGE_KEY);return value==='ar'||value==='en'?value:null;}catch{return null;}});
 const chooseLanguageRef=useRef(null);
 const [selectedLanguage,setSelectedLanguage]=useState(null);
 const [frameShown,setFrameShown]=useState(false);// the square only grows once the title has finished unmounting (EchoHome removes it 460ms after the tap)
 const [frameOpen,setFrameOpen]=useState(false);// phones portrait: one line until tapped (CSS only collapses it there)
 const [languageChosen,setLanguageChosen]=useState(()=>Boolean(rememberedLanguage()));
 const [chosenLanguage,setChosenLanguage]=useState(()=>headerIntroLanguage||rememberedLanguage()||lang.lang);
 const languageChosenRef=useRef(languageChosen),chosenLanguageRef=useRef(chosenLanguage);
 languageChosenRef.current=languageChosen;chosenLanguageRef.current=chosenLanguage;
 // A remembered language skips the chooser, but the rest of the page (Live, tree, ...) opens on the language choice, so announce it once.
 useEffect(()=>{const saved=rememberedLanguage();if(saved)onLanguageSelect?.(saved);},[]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{window.dispatchEvent(new CustomEvent('echo:hero-language-state',{detail:{selected:languageChosen}}));},[languageChosen]);
 const activeLanguage=selectedLanguage||lang.lang;
 const ar=activeLanguage==='ar';
 const narration=ar?arabicNarration:englishNarration;
 const initialAudioSource=useRef(narration.audio),activeNarration=useRef(narration);activeNarration.current=narration;
 const [phase,setPhase]=useState('idle');
 const [roomEntered,setRoomEntered]=useState(false);
 const phaseRef=useRef('idle'),stagingRef=useRef(false),pendingGreeting=useRef(null),priming=useRef(Promise.resolve());
 const [staging,setStaging]=useState(false);
 const audio=useRef(null),root=useRef(null),focus=useRef(null),request=useRef(0),id=useId();
 const [playing,setPlaying]=useState(false),[waiting,setWaiting]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(narration.duration),[error,setError]=useState('');
 const transportPosition=Math.floor(position*20)/20;
 useEffect(()=>{onTransportState?.({playing:playing&&!waiting&&!staging,engaged:phase==='started'||(frameOpen&&window.matchMedia('(orientation:portrait) and (max-width:1100px)').matches),language:selectedLanguage});},[playing,waiting,staging,phase,selectedLanguage,onTransportState,frameOpen]);
 // Keep timeline ticks local to the showcase instead of re-rendering the whole homepage.
 useEffect(()=>{window.dispatchEvent(new CustomEvent(HERO_EQUIPMENT_TIMELINE,{detail:{playing:playing&&!waiting&&!staging,language:selectedLanguage,position:transportPosition,started:phase==='started'&&!staging}}));},[playing,waiting,staging,selectedLanguage,transportPosition,phase]);
 const tr=(en,arabic)=>ar?arabic:en;
 const activeWord=wordAt(narration,position);
 const cueIndex=narration.cues.findIndex(cue=>activeWord>=cue.from&&activeWord<cue.to);
 const cue=narration.cues[Math.max(0,cueIndex)];
 const sync=()=>{
  const player=audio.current;if(!player)return;
  const offset=activeNarration.current.playbackOffset||0;
  // Keep even a long image-loading delay inside the silent lead-in.
  if(stagingRef.current){if(offset&&player.currentTime>=offset/2)player.currentTime=0;return;}
  setPosition(Math.max(0,player.currentTime-offset));
 };
 useEffect(()=>{setDuration(narration.duration);setPosition(0);},[narration]);
 useEffect(()=>{
  focus.current=createLiveAudioFocus({onLoseFocus:()=>audio.current?.pause()});
  const unsubscribe=subscribeArchivePlayerState(event=>{if(event.detail?.playing)audio.current?.pause();});
  const hidden=()=>{if(document.hidden)audio.current?.pause();};
  document.addEventListener('visibilitychange',hidden);
  const player=audio.current;
  return()=>{request.current++;player?.pause();focus.current?.close();unsubscribe();document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{
  if(!playing)return;
  let frame;
  const tick=()=>{sync();frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[playing]);
 const startPlayback=async()=>{
  const player=audio.current;if(!player)return;
  const attempt=++request.current;
  setError('');setWaiting(true);
  try{
   if(player.error)player.load();
   const offset=activeNarration.current.playbackOffset||0;
   if(player.readyState>0&&(player.ended||player.currentTime<offset))player.currentTime=offset;
   player.muted=false;player.volume=1;
   focus.current?.claim();archivePlayerCommand('pause');
   await player.play();
   if(attempt!==request.current)player.pause();else{
    if(player.currentTime<offset)player.currentTime=offset;
    setPlaying(!player.paused);sync();
   }
  }catch(e){if(attempt===request.current&&e.name!=='AbortError')setError(tr('The introduction could not play. Please try again.','ما قدرنا نشغّل المقدّمة. جرّب مرّة تانية.'));}
  finally{if(attempt===request.current)setWaiting(false);}
 };
 const pausePlayback=()=>{request.current++;audio.current?.pause();setPlaying(false);setWaiting(false);};
 // Starting playback releases the entry scroll lock. Keep that layout
 // transition at the hero origin instead of restoring a hidden body offset.
 // After a refresh on a later chapter the page restores that chapter; resetting to the hero here would throw the visitor back to VP1 and scroll them down a second time.
 const restoredChapter=()=>{try{const saved=sessionStorage.getItem('echo-home-section');return Boolean(saved&&saved!=='home');}catch{return false;}};
 useLayoutEffect(()=>{if(phase==='started'&&!restoredChapter())window.scrollTo({top:0,behavior:'instant'});},[phase]);
 const chooseLanguage=language=>{
  rememberLanguage(language);setLanguageChosen(true);onLanguageSelect?.(language);
  try{sessionStorage.removeItem(HEADER_INTRO_LANGUAGE_KEY);}catch{/* Storage unavailable */}
  const attempt=++request.current;
  const nextNarration=language==='ar'?arabicNarration:englishNarration;
  activeNarration.current=nextNarration;
  phaseRef.current='started';setPhase('started');
  setRoomEntered(true);
  setChosenLanguage(language);setSelectedLanguage(language);lang.setLanguage(language);setPosition(0);setError('');
  stagingRef.current=true;setStaging(true);pendingGreeting.current={language,attempt};
  const player=audio.current;
  if(player){
   // Start the actual, unmuted media element in the start gesture. Its silent
   // lead-in holds playback until the character is ready. Safari therefore
   // needs neither a later unmute nor a second user gesture to hear the voice.
   player.pause();player.src=nextNarration.audio;player.load();
   player.muted=false;player.volume=1;
   priming.current=player.play().then(()=>{}).catch(()=>{});
  }else{priming.current=Promise.resolve();}
  setPlaying(false);setWaiting(false);
  onBegin?.(language);
 };
 chooseLanguageRef.current=chooseLanguage;
 useEffect(()=>{
  if(!animationComplete||!pendingGreeting.current)return;
  const pending=pendingGreeting.current;
  let cancelled=false;
  priming.current.then(()=>{
   if(cancelled||pendingGreeting.current!==pending||request.current!==pending.attempt)return;
   pendingGreeting.current=null;stagingRef.current=false;setStaging(false);
   if(audio.current){if(audio.current.readyState>0)audio.current.currentTime=activeNarration.current.playbackOffset||0;audio.current.volume=1;}
   void startPlayback();
  });
  return()=>{cancelled=true;};
 },[animationComplete]);
 useEffect(()=>{
  if(window.location.hash||restoredChapter())return;
  window.scrollTo({top:0,behavior:'instant'});
 },[]);
 useEffect(()=>{
  const enter=event=>{
   if(event?.type==='echo:hero-language-request'){
    request.current++;pendingGreeting.current=null;stagingRef.current=false;setStaging(false);
    audio.current?.pause();setPlaying(false);setWaiting(false);setPosition(0);setError('');
    rememberLanguage(null);setLanguageChosen(false);setSelectedLanguage(null);setRoomEntered(false);
    phaseRef.current='idle';setPhase('idle');setFrameOpen(false);onLanguageReset?.();
    try{sessionStorage.removeItem(HEADER_INTRO_LANGUAGE_KEY);}catch{/* Storage unavailable */}
    root.current?.closest('.hero-introduction')?.scrollIntoView({block:'start',behavior:'instant'});
    requestAnimationFrame(()=>document.querySelector('.hero-language-modal .hero-language-entry button')?.focus({preventScroll:true}));
    return;
   }
   if(!languageChosenRef.current)return;
   if(root.current?.dataset.welcomePending!=='true'||document.querySelector('dialog[open]'))return;
   if(event?.cancelable)event.preventDefault();event?.stopImmediatePropagation?.();
   window.scrollTo({top:0,behavior:'instant'});
   chooseLanguageRef.current?.(chosenLanguageRef.current);
  };
  window.addEventListener('echo:hero-language-request',enter);
  return()=>{window.removeEventListener('echo:hero-language-request',enter);};
 },[]);
 const seek=value=>{if(audio.current&&Number.isFinite(value)){audio.current.currentTime=(narration.playbackOffset||0)+Math.max(0,Math.min(duration,value));sync();}};
 // The progress line is a rounded square drawn around the transcript: its length fills clockwise as the greeting plays, and dragging or tapping along it seeks.
 const frame=useRef(null),[box,setBox]=useState({w:0,h:0});
 useEffect(()=>{const element=frame.current;if(!element||typeof ResizeObserver==='undefined')return undefined;const observer=new ResizeObserver(()=>setBox({w:element.offsetWidth,h:element.offsetHeight}));observer.observe(element);setBox({w:element.offsetWidth,h:element.offsetHeight});return()=>observer.disconnect();},[languageChosen]);
 // The transcript is one list of all the greeting's lines; it slides along so the line being spoken stays in the middle of the square.
 const linesBox=useRef(null),linesList=useRef(null);
 useLayoutEffect(()=>{
  const box=linesBox.current,list=linesList.current;if(!box||!list)return;
  const line=list.children[0];if(!line)return;
  list.style.transform=`translateY(${Math.round(box.clientHeight/2-(line.offsetTop+line.offsetHeight/2))}px)`;
 },[cueIndex,activeWord,box.w,box.h,languageChosen,narration]);
 const seekFromFrame=event=>{
  if(staging||phase!=='started'||!duration||!box.w)return;
  const rect=frame.current.getBoundingClientRect(),w=rect.width,h=rect.height;
  let x=event.clientX-rect.left;const y=event.clientY-rect.top;if(ar)x=w-x;
  const dx=x-w/2,dy=y-h/2,k=Math.min((w/2)/(Math.abs(dx)||1e-6),(h/2)/(Math.abs(dy)||1e-6)),px=w/2+dx*k,py=h/2+dy*k,eps=.5;
  let along;if(py<=eps)along=px;else if(px>=w-eps)along=w+py;else if(py>=h-eps)along=w+h+(w-px);else along=2*w+h+(h-py);
  seek(Math.max(0,Math.min(1,along/(2*(w+h))))*duration);
 };
 const dragFrame=event=>{if(event.target.closest?.('button,input')&&!event.currentTarget.hasPointerCapture?.(event.pointerId))return;if(event.buttons===1||event.pointerType==='touch')seekFromFrame(event);};
 useEffect(()=>{if(!frameOpen){setFrameShown(false);return undefined;}const t=setTimeout(()=>setFrameShown(true),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:540);return()=>clearTimeout(t);},[frameOpen]);
 // Back to the one-line bar when the greeting is about to finish (last 1.5s).
 useEffect(()=>{if(playing&&duration>3&&position>=duration-1.5)setFrameOpen(false);},[playing,position,duration]);
 // Continuous line: slide the whole message under the centre mark. The offset is interpolated between the centres of the current and next word by the audio time, so its speed and acceleration follow the speech (pauses when paused).
 const tickerBox=useRef(null),tickerTrack=useRef(null);
 useEffect(()=>{
  if(!frameShown)return undefined;
  let raf=0;
  const step=()=>{
   const box=tickerBox.current,track=tickerTrack.current,player=audio.current;
   if(box&&track&&player){
    const words=narration.words,t=Math.max(0,player.currentTime-(narration.playbackOffset||0)),i=wordAt(narration,t),spans=track.children,a=spans[i],b=spans[i+1]||a;
    if(a){
     const next=words[i+1],span=next?Math.max(0.05,next.start-words[i].start):1,f=next?Math.min(1,Math.max(0,(t-words[i].start)/span)):0;
     const ca=a.offsetLeft+a.offsetWidth/2,cb=b.offsetLeft+b.offsetWidth/2;
     track.style.transform=`translate3d(${(box.clientWidth/2-(ca+(cb-ca)*f)).toFixed(1)}px,0,0)`;
    }
   }
   raf=requestAnimationFrame(step);
  };
  raf=requestAnimationFrame(step);
  return()=>cancelAnimationFrame(raf);
 },[frameShown,narration]);
 const togglePlay=()=>{if(selectedLanguage!==chosenLanguage||phase!=='started')chooseLanguage(chosenLanguage);else if(playing)pausePlayback();else void startPlayback();};
 // Tapping the collapsed greeting opens it and starts the greeting; tapping it again only collapses it (playback continues).
 const toggleFrame=()=>{if(!frameOpen){setFrameOpen(true);if(!playing&&!staging&&!waiting&&animationSettled)togglePlay();}else setFrameOpen(false);};
 // Stop, and also the end of the greeting: pause, rewind, and go back to the page as it was before the entrance (the entrance animation reverses).
 const stopIntro=()=>{pendingGreeting.current=null;pausePlayback();seek(0);phaseRef.current='idle';setPhase('idle');setFrameOpen(false);onStop?.();};
 return <div ref={root} className="hero-audio-introduction" data-room-entered={roomEntered?'true':'false'} data-welcome-pending={phase==='idle'?'true':undefined} data-started={position>0||playing?true:undefined}>
  {/* The curved lyrics over the record are removed; the sentence now shows as a subtitle above the player. */}
  {!languageChosen&&<FullscreenLanguageChooser onChoose={language=>{rememberLanguage(language);setChosenLanguage(language);lang.setLanguage(language);setLanguageChosen(true);onLanguageSelect?.(language);}}/>}
  <div className="hero-intro-player" aria-label={tr('Echo introduction — English','مقدّمة إيكو — بالعربي')}>
   <div className="hero-intro-frame" ref={frame} role="button" tabIndex={0} aria-expanded={frameShown} onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();toggleFrame();}}} onClick={event=>{if(event.target.closest?.('button,input')||!window.matchMedia('(orientation:portrait) and (max-width:1100px)').matches)return;toggleFrame();}} onPointerDown={event=>{if(event.target.closest?.('button,input')||window.matchMedia('(orientation:portrait) and (max-width:760px)').matches)return;event.currentTarget.setPointerCapture?.(event.pointerId);seekFromFrame(event);}} onPointerMove={dragFrame} data-ready={phase==='started'&&!staging?'true':undefined} data-open={frameShown?'true':'false'}>
    <svg className="hero-intro-frame-line" width="100%" height="100%" aria-hidden="true"><rect className="is-track" x="2" y="2" width={Math.max(0,box.w-4)} height={Math.max(0,box.h-4)} rx="20"/><rect className="is-fill" x="2" y="2" width={Math.max(0,box.w-4)} height={Math.max(0,box.h-4)} rx="20" pathLength="100" strokeDasharray={`${duration?Math.min(100,position/duration*100):0} 100`}/></svg>
   <div className="hero-intro-meta"><span>{tr('ECHO GREETING','ترحيب إيكو')}</span><time dir="ltr">{introClock(position)} / {introClock(duration)}</time></div>
   {phase==='idle'&&<p className="hero-intro-start-hint">{tr('Press the play button to start the message.','اضغط زر التشغيل لبدء الرسالة.')}</p>}
    <div className="hero-intro-stage" data-active="false"/>
    <div className="hero-intro-ticker" ref={tickerBox} aria-hidden="true" dir={ar?'rtl':'ltr'} lang={ar?'ar':'en'}><div className="hero-intro-ticker-track" ref={tickerTrack}>{narration.words.map((word,index)=><span key={index} className={index===activeWord?'is-active':index<activeWord?'is-said':undefined}>{word.text} </span>)}</div></div>
   <div className={`hero-intro-subtitle hero-intro-lines${phase==='started'&&!staging&&(playing||position>0)&&cue?'':' is-idle'}`} dir={ar?'rtl':'ltr'} lang={ar?'ar':'en'} aria-hidden="true" ref={linesBox}>
    <div className="hero-intro-list" ref={linesList}>{/* Line by line: only the current line is mounted; the next line replaces it. */}{(cueIndex<0?[]:[narration.cues[cueIndex]]).map(line=><p key={cueIndex} className="is-current">{narration.words.slice(line.from,line.to).map((word,offset)=>{const index=line.from+offset;return <span key={index} className={index===activeWord?'is-active':index<activeWord?'is-said':undefined}>{word.text} </span>;})}</p>)}</div>
   </div>
   <input type="range" className="hero-intro-seek" aria-label={tr('Greeting position','موضع الترحيب')} min="0" max={duration||1} step="0.1" value={Math.min(position,duration||1)} disabled={staging||phase!=='started'} style={{'--seek':`${duration?Math.min(100,position/duration*100):0}%`}} onChange={event=>seek(Number(event.target.value))}/>
   <div className="hero-intro-controls hero-intro-controls-inline" role="group" aria-label={tr('Introduction playback','التحكم بالمقدّمة')} aria-busy={staging||waiting} dir="ltr">
   <button type="button" className="hero-intro-launch hero-intro-transport-button" disabled={staging||waiting||!animationSettled} aria-controls={`intro-audio-${id}`} aria-busy={staging||waiting||!animationSettled} aria-label={chosenLanguage==='ar'?(playing&&chosenLanguage===selectedLanguage?'إيقاف المقدّمة مؤقتاً':'تشغيل المقدّمة بالعربية'):(playing&&chosenLanguage===selectedLanguage?'Pause introduction':'Play introduction in English')} onClick={()=>{if(!playing)setFrameOpen(true);togglePlay();}}>
    <span className="hero-intro-launch-face" aria-hidden="true">
     <svg viewBox="0 0 100 100" focusable="false">
      <defs><linearGradient id={`intro-gold-${id}`} x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#fff0ba"/><stop offset=".35" stopColor="#d9b46e"/><stop offset=".7" stopColor="#ab7c3e"/><stop offset="1" stopColor="#e3c184"/></linearGradient></defs>
      {playing&&chosenLanguage===selectedLanguage?<g fill={`url(#intro-gold-${id})`} stroke="#f2d79b" strokeWidth="1.4"><rect x="30" y="24" width="14" height="52" rx="4"/><rect x="57" y="24" width="14" height="52" rx="4"/></g>:<path d="M34 21 Q29 18 29 25 L29 75 Q29 82 35 79 L78 55 Q85 50 78 46 Z" fill={`url(#intro-gold-${id})`} stroke="#f2d79b" strokeWidth="1.4"/>}
     </svg>
    </span>
   </button>
    <button type="button" className="hero-intro-launch hero-intro-transport-button" disabled={staging||phase!=='started'} onClick={()=>seek((audio.current?.currentTime||0)-(narration.playbackOffset||0)-10)} aria-label={tr('Rewind 10 seconds','رجوع ١٠ ثواني')} title={tr('Rewind 10 seconds','رجوع ١٠ ثواني')}><span className="hero-intro-launch-face" aria-hidden="true"><span className="hero-intro-control-symbol"><RotateCcw size={25}/><span className="hero-intro-skip-seconds">10</span></span></span></button>
    <button type="button" className="hero-intro-launch hero-intro-transport-button" disabled={staging||phase!=='started'} onClick={stopIntro} aria-label={tr('Stop introduction','إيقاف المقدّمة')} title={tr('Stop','إيقاف')}><span className="hero-intro-launch-face" aria-hidden="true"><span className="hero-intro-control-symbol"><Square size={21} fill="currentColor"/></span></span></button>
    <button type="button" className="hero-intro-launch hero-intro-transport-button" disabled={staging||phase!=='started'} onClick={()=>seek((audio.current?.currentTime||0)-(narration.playbackOffset||0)+10)} aria-label={tr('Forward 10 seconds','تقديم ١٠ ثواني')} title={tr('Forward 10 seconds','تقديم ١٠ ثواني')}><span className="hero-intro-launch-face" aria-hidden="true"><span className="hero-intro-control-symbol"><RotateCw size={25}/><span className="hero-intro-skip-seconds">10</span></span></span></button>
    <button type="button" className="hero-intro-launch hero-intro-transport-button hero-intro-skip-down" onClick={()=>{pendingGreeting.current=null;request.current++;audio.current?.pause();onSkip?.();}} aria-label={tr('Skip the introduction and continue to Music','تخطّي المقدّمة والمتابعة إلى الموسيقى')} title={tr('Continue to Music','المتابعة إلى الموسيقى')}><span className="hero-intro-launch-face" aria-hidden="true"><span className="hero-intro-control-symbol"><ChevronsDown size={27}/></span></span></button>
   </div>
   </div>
   {/* No "Preparing animation…" line while it loads; only a real failure is shown, with a retry. */}{!animationReady&&animationFailed&&<p className="hero-intro-preparing" role="status">{tr('Animation could not load.','تعذّر تحميل الحركة.')} <button type="button" onClick={onAnimationRetry}>{tr('Retry','إعادة المحاولة')}</button></p>}
   {error&&<p role="alert" className="hero-intro-error">{error}</p>}
  </div>
  {phase==='started'&&!staging&&<p className="curved-intro-accessible" dir={ar?'rtl':'ltr'} lang={ar?'ar':'en'} aria-live="polite" aria-atomic="true">{cue.text}</p>}
  <audio id={`intro-audio-${id}`} ref={audio} preload="auto" playsInline src={initialAudioSource.current} lang={ar?'ar':'en'} onLoadedMetadata={()=>{const value=audio.current.duration-(activeNarration.current.playbackOffset||0);if(Number.isFinite(value))setDuration(value);}} onTimeUpdate={sync} onSeeked={sync} onPlaying={()=>{if(!stagingRef.current){setPlaying(true);setWaiting(false);}}} onPause={()=>{if(!stagingRef.current){setPlaying(false);setWaiting(false);sync();}}} onWaiting={()=>{if(!stagingRef.current)setWaiting(true);}} onEnded={()=>{setPlaying(false);setWaiting(false);setFrameOpen(false);sync();if(phaseRef.current==='started')stopIntro();}} onError={()=>{if(!stagingRef.current){setPlaying(false);setWaiting(false);setError(tr('The introduction is unavailable. Please try again.','المقدّمة مو متاحة هلّق. جرّبوا مرّة تانية.'));}}}/>
 </div>;
}
