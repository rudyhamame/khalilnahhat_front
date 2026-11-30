import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {ChevronDown,ChevronUp,Mic,MicOff,Pause,SlidersHorizontal,Pencil,Phone,Play,PhoneOff,Video,VideoOff,X} from 'lucide-react';
import {apiRequest} from '../lib/api';
import {mergeMeetingMessages} from '../lib/meetingChat';
import {canStartMeetingCall,meetingOfferAction,meetingPresenceVisible} from '../lib/meetingCallPolicy';
import MeetingChat from './MeetingChat';
import './meetingRoom.css';
import BookMeetingDialog from './BookMeetingDialog';
import {startRingtone} from '../lib/ringtone';
import MicMeter from './MicMeter';
import {useMeetingDevices} from './useMeetingDevices';

// Online meeting between the client and Khalil: chat, voice call and video call (WebRTC, signalled through the server).
export default function CallChatPanel({meetingId,bookingId,request,token,ar=false,onClose,onEnded,embedded=true}){
  const callWindowId=useId(),[callWindowOpen,setCallWindowOpen]=useState(true);
  const [booking,setBooking]=useState(false),[booked,setBooked]=useState(null),[now,setNow]=useState(()=>Date.now());
  const [info,setInfo]=useState(null),[error,setError]=useState(''),[peerOnline,setPeerOnline]=useState(false);
  // A countdown in the header during the last 30 minutes before the appointment starts.
  const appointmentStart=info?.appointment?.start||booked?.start||(!bookingId?info?.meeting?.start:null),untilStart=appointmentStart?new Date(appointmentStart).getTime()-now:null;
  useEffect(()=>{if(!appointmentStart)return;const timer=setInterval(()=>setNow(Date.now()),untilStart!==null&&untilStart<=31*60000?1000:15000);return()=>clearInterval(timer);},[appointmentStart,untilStart!==null&&untilStart<=31*60000]);
  const appointmentEnd=appointmentStart?new Date(appointmentStart).getTime()+((info?.appointment?.durationMin||booked?.durationMin)||30)*60000:null,appointmentEnded=appointmentEnd!==null&&now>appointmentEnd;
  const countdown=untilStart!==null&&untilStart>0&&untilStart<=30*60000?`${String(Math.floor(untilStart/60000)).padStart(2,'0')}:${String(Math.floor(untilStart/1000)%60).padStart(2,'0')}`:'';
  useEffect(()=>{if(!bookingId||booking)return;let alive=true;apiRequest('/meetings/mine',{token}).then(result=>{if(alive)setBooked((result.items||[]).find(item=>item.bookingRequestId===bookingId&&new Date(item.start).getTime()+(item.durationMin||30)*60000>Date.now())||null);}).catch(()=>{});return()=>{alive=false;};},[bookingId,token,booking]);
  const tr=(en,arabic)=>ar?arabic:en;
  const base=bookingId?`/bookings/${encodeURIComponent(bookingId)}/room`:`/meetings/${meetingId}/room`;
  const [messages,setMessages]=useState([]),[text,setText]=useState(''),[sending,setSending]=useState(false);
  const seenPending=useRef(new Set());
  const [call,setCall]=useState({state:'idle',kind:'voice'}),[incoming,setIncoming]=useState(null),[notice,setNotice]=useState(''),[clientJoined,setClientJoined]=useState(false),[ending,setEnding]=useState(false),[answering,setAnswering]=useState(false);
  const [muted,setMuted]=useState(false),[cameraOff,setCameraOff]=useState(true),[held,setHeld]=useState(false),[mixerId,setMixerId]=useState(''),[mixerOpen,setMixerOpen]=useState(false),mix=useRef(null),[camPreview,setCamPreview]=useState(false),[camId,setCamId]=useState(''),camStream=useRef(null),camVideo=useRef(null);
  const pc=useRef(null),local=useRef(null),pendingCandidates=useRef([]),cursors=useRef({signal:0,message:0});
  const remoteVideo=useRef(null),localVideo=useRef(null),infoRef=useRef(null),incomingRef=useRef(null),callRef=useRef(call);
  callRef.current=call;incomingRef.current=incoming;infoRef.current=info;
  const deviceControls=useMeetingDevices({streamRef:local,peerRef:pc,ar});
  const resetDevices=deviceControls.reset;

  const send=useCallback((type,data)=>apiRequest(`${base}/signal`,{method:'POST',token,body:{type,data}}).catch(error=>{if(type==='offer'||type==='answer')throw error;}),[base,token]);
  const cleanup=useCallback(()=>{
    mix.current?.stream.getTracks().forEach(track=>track.stop());mix.current?.ctx.close().catch(()=>{});mix.current=null;setMixerId('');setMixerOpen(false);
    pc.current?.close();pc.current=null;pendingCandidates.current=[];
    resetDevices();
    if(remoteVideo.current)remoteVideo.current.srcObject=null;if(localVideo.current)localVideo.current.srcObject=null;
    setMuted(false);setCameraOff(true);setHeld(false);setCall({state:'idle',kind:'voice'});
  },[resetDevices]);
  const media=deviceControls.getMedia;
  const connection=kind=>{
    const peer=new RTCPeerConnection({iceServers:infoRef.current?.iceServers||[{urls:'stun:stun.l.google.com:19302'}]});
    pc.current=peer;
    local.current?.getTracks().forEach(track=>peer.addTrack(track,local.current));
    peer.onicecandidate=event=>{if(event.candidate)send('candidate',event.candidate.toJSON());};
    peer.ontrack=event=>{if(remoteVideo.current&&event.streams[0])remoteVideo.current.srcObject=event.streams[0];setCall(current=>current.state==='idle'?current:{...current,state:'active'});}; // the other side's media arrived: the call is established
    peer.oniceconnectionstatechange=()=>{if(['connected','completed'].includes(peer.iceConnectionState))setCall(current=>current.state==='idle'?current:{...current,state:'active'});};
    peer.onconnectionstatechange=()=>{
      if(peer.connectionState==='connected'&&pc.current===peer&&callRef.current.state!=='idle')setCall({state:'active',kind});
      if(['failed','closed'].includes(peer.connectionState)&&pc.current===peer){cleanup();setNotice(tr('The call ended.','انتهت المكالمة.'));}
    };
    return peer;
  };
  const flushCandidates=async()=>{for(const candidate of pendingCandidates.current.splice(0))await pc.current?.addIceCandidate(candidate).catch(()=>{});};

  const startCall=async kind=>{
    if(!canStartMeetingCall(infoRef.current)||deviceControls.busy||callRef.current.state!=='idle')return;
    setNotice('');setError('');
    try{
      await media(kind);setCall({state:'calling',kind});
      const peer=connection(kind),offer=await peer.createOffer();await peer.setLocalDescription(offer);
      await send('offer',{sdp:offer.sdp,kind});
    }catch(e){if(e.name==='AbortError')return;cleanup();setError(e.name==='NotSupportedError'?e.message:e.name==='NotAllowedError'?tr('Allow the microphone (and camera) to call.','اسمح بالميكروفون (والكاميرا) للاتصال.'):tr('The call could not start.','تعذر بدء المكالمة.'));}
  };
  const accept=async()=>{
    const offer=incomingRef.current;if(infoRef.current?.role!=='guest'||!offer)return;
    setIncoming(null);setAnswering(false);setNotice('');
    try{
      await media(offer.kind);setCall({state:'connecting',kind:offer.kind});
      const peer=connection(offer.kind);await peer.setRemoteDescription({type:'offer',sdp:offer.sdp});await flushCandidates();
      const answer=await peer.createAnswer();await peer.setLocalDescription(answer);await send('answer',{sdp:answer.sdp});
    }catch(e){if(e.name==='AbortError')return;cleanup();send('decline');setError(e.name==='NotSupportedError'?e.message:e.name==='NotAllowedError'?tr('Allow the microphone (and camera) to answer.','اسمح بالميكروفون (والكاميرا) للرد.'):tr('The call could not connect.','تعذر الاتصال.'));}
  };
  // Accepting first opens the same device preview, so the receiver sets mic / camera before going live; "Join" then answers.
  const beginAnswer=()=>{const offer=incomingRef.current;if(infoRef.current?.role!=='guest'||!offer)return;if(window.matchMedia('(pointer: coarse)').matches){void accept();return;}setAnswering(true);void deviceControls.togglePreview(offer.kind);};
  const decline=()=>{setIncoming(null);setAnswering(false);deviceControls.reset();send('decline');};
  useEffect(()=>{if(!incoming&&answering){setAnswering(false);deviceControls.reset();}},[incoming,answering]); // eslint-disable-line react-hooks/exhaustive-deps
  const hangUp=()=>{send('hangup');cleanup();};
  const endMeeting=async()=>{
    if(infoRef.current?.role!=='host'||ending)return;
    setEnding(true);setError('');
    try{await apiRequest(`/meetings/${meetingId}/end`,{method:'POST',token});cleanup();(onEnded||onClose)();}
    catch(failure){setError(failure.message||tr('The meeting could not be ended. Try again.','تعذر إنهاء الاجتماع. حاول مجدداً.'));}
    finally{setEnding(false);}
  };
  const toggleMute=()=>{const track=local.current?.getAudioTracks()[0];if(track){const enabled=!track.enabled;deviceControls.setEnabled('audio',enabled);setMuted(!enabled);}};
  // Hold: silences and hides me (my mic and camera are switched off) and mutes the other person on my side, until I resume.
  // Admin: an extra audio input (for example a mixer on a USB interface) is mixed with the microphone and sent as the call's audio.
  const stopMixer=async()=>{const current=mix.current;if(!current)return;mix.current=null;setMixerId('');const sender=pc.current?.getSenders().find(item=>item.track?.kind==='audio');await sender?.replaceTrack(current.micTrack).catch(()=>{});current.stream.getTracks().forEach(track=>track.stop());current.ctx.close().catch(()=>{});};
  const startMixer=async id=>{
    if(!id){await stopMixer();return;}
    const peer=pc.current,micTrack=local.current?.getAudioTracks()[0];if(!peer||!micTrack)return;
    await stopMixer();
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:id},echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination();
      ctx.createMediaStreamSource(new MediaStream([micTrack])).connect(dest);ctx.createMediaStreamSource(stream).connect(dest);
      const mixed=dest.stream.getAudioTracks()[0],sender=peer.getSenders().find(item=>item.track?.kind==='audio');
      await sender?.replaceTrack(mixed);mixed.enabled=!held;mix.current={ctx,stream,mixed,micTrack};setMixerId(id);
    }catch(e){setNotice(e.name==='NotAllowedError'?tr('Allow audio input to connect the mixer.','اسمح بالدخل الصوتي لتوصيل الميكسر.'):tr('The mixer input could not be opened.','تعذر فتح دخل الميكسر.'));}
  };
  const toggleHold=()=>{const next=!held;setHeld(next);deviceControls.setEnabled('audio',!next&&!muted);if(call.kind==='video')deviceControls.setEnabled('video',!next&&!cameraOff);if(mix.current)mix.current.mixed.enabled=!next;if(remoteVideo.current)remoteVideo.current.muted=next;};
  useEffect(()=>{if(!incoming||answering||info?.role!=='guest')return undefined;return startRingtone();},[incoming,answering,info?.role]);
  useEffect(()=>{if(info?.role==='host'&&incoming){incomingRef.current=null;setIncoming(null);setAnswering(false);}},[info?.role,incoming]);
  useEffect(()=>{if(!notice)return undefined;const timer=setTimeout(()=>setNotice(''),5000);return()=>clearTimeout(timer);},[notice]); // notices such as "The call was declined." disappear by themselves
  // The camera is part of the voice call: the first press opens it (a video track is added and the call renegotiated, so both people can see); after that it switches the camera off and on.
  const renegotiate=async()=>{const peer=pc.current;if(!peer)return;const offer=await peer.createOffer();await peer.setLocalDescription(offer);await send('offer',{sdp:offer.sdp,kind:'video',renegotiate:true});};
  // First a preview (pick the camera), then "Open camera" adds it to the call.
  const stopCamPreview=()=>{camStream.current?.getTracks().forEach(track=>track.stop());camStream.current=null;setCamPreview(false);};
  const showCamPreview=async id=>{
    try{
      camStream.current?.getTracks().forEach(track=>track.stop());
      const stream=await navigator.mediaDevices.getUserMedia({video:id?{deviceId:{exact:id}}:true});
      camStream.current=stream;setCamId(id||stream.getVideoTracks()[0]?.getSettings().deviceId||'');setCamPreview(true);void deviceControls.refresh();
    }catch(e){camStream.current=null;setCamPreview(false);setNotice(e.name==='NotAllowedError'?tr('Allow the camera to turn it on.','اسمح بالكاميرا لتشغيلها.'):tr('The camera could not be opened.','تعذر فتح الكاميرا.'));}
  };
  useEffect(()=>{if(camVideo.current)camVideo.current.srcObject=camStream.current;},[camPreview,camId]);
  useEffect(()=>()=>{camStream.current?.getTracks().forEach(track=>track.stop());},[]);
  const openCamera=async()=>{
    const video=camStream.current?.getVideoTracks()[0];if(!video)return;
    camStream.current=null;setCamPreview(false);
    local.current?.addTrack(video);pc.current?.addTrack(video,local.current);
    setCameraOff(false);setCall(current=>({...current,kind:'video'}));
    try{await renegotiate();}catch{setNotice(tr('The camera could not be opened.','تعذر فتح الكاميرا.'));}
  };
  const toggleCamera=async()=>{
    const track=local.current?.getVideoTracks()[0];
    if(track&&track.readyState==='live'){const enabled=!track.enabled;deviceControls.setEnabled('video',enabled);setCameraOff(!enabled);return;}
    if(camPreview){stopCamPreview();return;}
    await showCamPreview('');
  };

  const handleSignal=async signal=>{
    const peer=pc.current;
    if(signal.type==='offer'){
      const action=meetingOfferAction({role:infoRef.current?.role,state:callRef.current.state,hasPeer:Boolean(peer),renegotiate:signal.data?.renegotiate});
      if(action==='incoming'){const offer={sdp:signal.data.sdp,kind:signal.data.kind==='video'?'video':'voice'};incomingRef.current=offer;setIncoming(offer);}
      else if(action==='renegotiate'){await peer.setRemoteDescription({type:'offer',sdp:signal.data.sdp}).catch(()=>{});const answer=await peer.createAnswer().catch(()=>null);if(answer){await peer.setLocalDescription(answer);await send('answer',{sdp:answer.sdp});}if(signal.data.kind==='video')setCall(current=>({...current,kind:'video'}));}

    }
    else if(signal.type==='answer'&&peer&&peer.signalingState==='have-local-offer'){await peer.setRemoteDescription({type:'answer',sdp:signal.data.sdp}).catch(()=>{});await flushCandidates();setCall(current=>({...current,state:'connecting'}));}
    else if(signal.type==='candidate'){if(peer?.remoteDescription)await peer.addIceCandidate(signal.data).catch(()=>{});else if(incomingRef.current||callRef.current.state!=='idle')pendingCandidates.current.push(signal.data);}
    else if(signal.type==='hangup'){setIncoming(null);if(callRef.current.state!=='idle'){cleanup();setNotice(tr('The other person ended the call.','أنهى الطرف الآخر المكالمة.'));}}
    else if(signal.type==='decline'){cleanup();}
  };

  useEffect(()=>{let alive=true;apiRequest(base,{token}).then(result=>{if(alive){setInfo(result);setClientJoined(Boolean(result.meeting.clientJoinedAt));}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[base,token]);
  useEffect(()=>{
    if(!info)return undefined;
    let stop=false,timer;
    const poll=async()=>{
      try{
        const result=await apiRequest(`${base}/poll?signal=${cursors.current.signal}&message=${cursors.current.message}`,{token});
        if(stop)return;
        setPeerOnline(result.peerOnline===true);if(Object.hasOwn(result,'appointment'))setInfo(current=>current&&JSON.stringify(current.appointment)!==JSON.stringify(result.appointment)?{...current,appointment:result.appointment}:current);setClientJoined(Boolean(result.clientJoinedAt));
        cursors.current.message=Math.max(cursors.current.message,result.messageCursor||0,...result.messages.map(item=>item.revision||item.seq));if(result.messages.length)setMessages(current=>mergeMeetingMessages(current,result.messages));
        for(const signal of result.signals){cursors.current.signal=signal.seq;await handleSignal(signal);}
      }catch(e){if(!stop){if([404,410].includes(e.status)){cleanup();setIncoming(null);setPeerOnline(false);setInfo(null);setError(tr('This meeting has ended or is no longer available.','انتهى هذا الاجتماع أو لم يعد متاحاً.'));}else if(/opens|closed/i.test(e.message))setError(e.message);}}
      finally{if(!stop)timer=setTimeout(poll,1000);}
    };
    poll();
    return()=>{stop=true;clearTimeout(timer);};
  // handleSignal reads fresh state through refs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[Boolean(info),base,token]);
  useEffect(()=>()=>{pc.current?.close();local.current?.getTracks().forEach(track=>track.stop());},[]);
  // The local video element mounts after camera capture starts. Attach its stream after that render.
  useEffect(()=>{if(localVideo.current)localVideo.current.srcObject=local.current;},[call.kind,call.state,deviceControls.previewing,deviceControls.previewKind,deviceControls.revision]);

  const editMessage=async(seq,value)=>{
    const result=await apiRequest(`${base}/message/${seq}`,{method:'PATCH',token,body:{text:value}});
    setMessages(current=>mergeMeetingMessages(current,[result.item]));
  };
  const markSeen=useCallback(async ids=>{
    const fresh=ids.filter(id=>!seenPending.current.has(id));if(!fresh.length)return;
    fresh.forEach(id=>seenPending.current.add(id));
    try{const result=await apiRequest(`${base}/message/seen`,{method:'POST',token,body:{ids:fresh}});setMessages(current=>mergeMeetingMessages(current,result.items));}
    catch{/* A later visible-message check retries the receipt. */}
    finally{fresh.forEach(id=>seenPending.current.delete(id));}
  },[base,token]);
  const submit=async event=>{
    event.preventDefault();const original=text,value=text.trim();if(!value||!info||sending)return;setSending(true);setError('');
    try{const result=await apiRequest(`${base}/message`,{method:'POST',token,body:{text:value}});setMessages(current=>mergeMeetingMessages(current,[result.item]));setText(current=>current===original?'':current);}
    catch(e){setError(e.message);}
    finally{setSending(false);}
  };
  // The administrator can call only during an active appointment (30 minutes before it starts until it ends); the server enforces the same.
  const appointmentActive=Boolean(info?.appointment)&&now>=new Date(info.appointment.start).getTime()-30*60000&&now<=new Date(info.appointment.start).getTime()+(info.appointment.durationMin||30)*60000;
  const showPeerPresence=info?.role==='host'||info?.role==='guest'&&meetingPresenceVisible(info.appointment,now);
  const online=showPeerPresence&&peerOnline;
  const calling=call.state!=='idle',showVideo=calling&&call.kind==='video';
  const callWindowVisible=callWindowOpen||Boolean(incoming)||answering;
  const canEnd=!bookingId&&info?.role==='host'&&clientJoined;
  const who=info?(info.role==='host'?info.meeting.clientName||tr('Client','العميل'):'Khalil'):'';
  const content=<>
      <header><div><strong>{bookingId?tr('Meet Echo','قابل إيكو'):tr('Online meeting','اجتماع عبر الإنترنت')}</strong>{bookingId&&request?<small><a href="/dashboard/meetings" className="meeting-room-book" onClick={event=>{event.preventDefault();setBooking(true);}}>{booked?new Date(booked.start).toLocaleString(ar?'ar-CA':'en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'}):tr('Book a meeting','احجز اجتماعاً')}</a>{booked&&<button type="button" className="meeting-room-edit-appointment" aria-label={tr('Edit appointment','تعديل الموعد')} title={tr('Edit appointment','تعديل الموعد')} onClick={()=>setBooking(true)}><Pencil size={12} aria-hidden="true"/></button>}</small>:info&&<small>{tr('with','مع')} {who}{!bookingId&&<> · {new Date(info.meeting.start).toLocaleString(ar?'ar-CA':'en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'})}</>}</small>}</div>
        <span className={`meeting-room-presence${online?' is-on':''}`}>{online&&<i/>}{online?tr(`${who} is online now`,`${who} متصل الآن`):showPeerPresence&&info?.role==='guest'?tr('Not here yet','لم ينضم بعد'):booked||info?.appointment?(countdown?<span className="meeting-room-countdown" role="timer" aria-label={tr('Time until the meeting starts','الوقت المتبقي لبدء الاجتماع')}>{tr('Starts in','يبدأ خلال')} <b>{countdown}</b></span>:(appointmentEnded?tr('Appointment ended','انتهى الموعد'):tr('Appointment booked','تم حجز الموعد'))):bookingId?tr('No appointment booked','لا يوجد موعد محجوز'):tr('Not here yet','لم ينضم بعد')}</span>
        {!calling&&info?.role==='host'&&appointmentActive&&<span className="meeting-room-start"><button type="button" aria-label={tr('Voice call','مكالمة صوتية')} title={tr('Voice call','مكالمة صوتية')} onClick={()=>{setCallWindowOpen(true);deviceControls.togglePreview('voice');}} disabled={!info||deviceControls.busy||Boolean(incoming)}><Phone size={20} strokeWidth={1.8}/></button></span>}
        {embedded&&<button type="button" className="meeting-room-window-toggle" aria-label={callWindowVisible?tr('Close call window','إغلاق نافذة المكالمة'):tr('Open call window','فتح نافذة المكالمة')} title={callWindowVisible?tr('Close call window','إغلاق نافذة المكالمة'):tr('Open call window','فتح نافذة المكالمة')} aria-expanded={callWindowVisible} aria-controls={callWindowId} disabled={Boolean(incoming)||answering} onClick={()=>setCallWindowOpen(value=>!value)}>{callWindowVisible?<ChevronUp size={15} aria-hidden="true"/>:<ChevronDown size={15} aria-hidden="true"/>}</button>}
        {!embedded&&<button type="button" aria-label={tr('Leave the meeting room','مغادرة الغرفة')} title={tr('Leave','مغادرة')} onClick={()=>{hangUp();onClose();}}><X size={18}/></button>}</header>
      {error&&<p className="meeting-room-error" role="alert">{error}</p>}
      <div className={`meeting-room-body${callWindowVisible?'':' is-call-window-closed'}`}>
        <section id={callWindowId} className="meeting-room-call" hidden={!callWindowVisible} aria-label={tr('Call','المكالمة')}>
          <div className={`meeting-room-stage${calling?' is-live':''}`}>
            <video ref={remoteVideo} autoPlay playsInline className={showVideo?'':'is-audio'}/>
            {(showVideo||deviceControls.previewing&&deviceControls.previewKind==='video')&&<video ref={localVideo} autoPlay playsInline muted className={showVideo?'meeting-room-self':'meeting-room-preview'}/>}
            {deviceControls.previewing&&deviceControls.previewKind==='video'&&<span className="meeting-room-preview-label">{tr('Your preview · not shared','معاينتك · غير مشتركة')}</span>}
            {!calling&&(!incoming||answering)&&deviceControls.previewing&&deviceControls.previewKind==='voice'&&<div className="meeting-room-idle"><Mic size={30} strokeWidth={1.4}/><select className="meeting-room-mic-select" aria-label={tr('Microphone','الميكروفون')} value={deviceControls.selected.audio} disabled={deviceControls.busy} onChange={event=>deviceControls.change('audio',event.target.value)}><option value="">{tr('System default microphone','ميكروفون النظام الافتراضي')}</option>{deviceControls.devices.audio.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Microphone','الميكروفون')} ${index+1}`}</option>)}</select><MicMeter stream={local.current} revision={deviceControls.revision} label={tr('Microphone level','مستوى الميكروفون')}/><p>{tr('Say something to test it · not shared yet','قل شيئاً لاختباره · غير مشترك بعد')}</p></div>}
            {!calling&&!incoming&&!deviceControls.previewing&&<div className="meeting-room-idle"><Phone size={30} strokeWidth={1.4}/><p>{info?.role==='guest'?!showPeerPresence?tr('Chat is always available. Calls take place during your booked appointment.','الدردشة متاحة دائماً. تُجرى المكالمات أثناء موعدك المحجوز.'):online?tr('Khalil will call you here. You can chat any time.','سيتصل بك خليل هنا. يمكنك الدردشة في أي وقت.'):tr('Waiting for Khalil to join your appointment. You can chat any time.','بانتظار انضمام خليل إلى موعدك. يمكنك الدردشة في أي وقت.'):peerOnline?(appointmentActive?tr('Click the call icon above, choose your devices in the preview, then start the call. Or just chat.','اضغط أيقونة الاتصال أعلاه، اختر أجهزتك في المعاينة، ثم ابدأ المكالمة. أو تحدث كتابةً.'):tr('You can call this client during an active appointment (from 30 minutes before it starts until it ends). Chat is always open.','يمكنك الاتصال بهذا العميل أثناء موعد نشط (من 30 دقيقة قبل بدايته حتى نهايته). الدردشة متاحة دائماً.')):tr('Waiting for the other person. You can chat now and call once they are here.','بانتظار الطرف الآخر. يمكنك الكتابة الآن والاتصال عند حضوره.')}</p></div>}
            {calling&&call.kind==='voice'&&<div className="meeting-room-idle"><Phone size={30} strokeWidth={1.4}/><p>{call.state==='active'?tr('Voice call connected','المكالمة الصوتية متصلة'):call.state==='connecting'?tr('Connecting…','جارٍ الاتصال…'):tr('Calling…','جارٍ الاتصال…')}</p></div>}
            {incoming&&!answering&&info?.role==='guest'&&<div className="meeting-room-incoming" role="alert"><p><strong>{who||'Khalil'}</strong> {tr('is calling','يتصل بك')}<small>{incoming.kind==='video'?tr('Video call','مكالمة مرئية'):tr('Voice call','مكالمة صوتية')}</small></p><div className="meeting-room-ring-actions"><button type="button" className="is-accept" disabled={deviceControls.busy} onClick={beginAnswer} aria-label={tr('Accept','قبول')} title={tr('Accept','قبول')}><Phone size={16}/></button><button type="button" className="is-decline" onClick={decline} aria-label={tr('Decline','رفض')} title={tr('Decline','رفض')}><PhoneOff size={16}/></button></div></div>}
            {!calling&&(!incoming||answering)&&deviceControls.previewing&&deviceControls.previewKind==='video'&&<div className="meeting-room-preview-devices"><select className="meeting-room-mic-select" aria-label={tr('Camera','الكاميرا')} value={deviceControls.selected.video} disabled={deviceControls.busy} onChange={event=>deviceControls.change('video',event.target.value)}><option value="">{tr('System default camera','كاميرا النظام الافتراضية')}</option>{deviceControls.devices.video.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Camera','الكاميرا')} ${index+1}`}</option>)}</select><select className="meeting-room-mic-select" aria-label={tr('Microphone','الميكروفون')} value={deviceControls.selected.audio} disabled={deviceControls.busy} onChange={event=>deviceControls.change('audio',event.target.value)}><option value="">{tr('System default microphone','ميكروفون النظام الافتراضي')}</option>{deviceControls.devices.audio.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Microphone','الميكروفون')} ${index+1}`}</option>)}</select></div>}
            {notice&&<div className="meeting-room-stage-notice" role="status"><span>{notice}</span><button type="button" aria-label={tr('Dismiss','إغلاق')} title={tr('Dismiss','إغلاق')} onClick={()=>setNotice('')}><X size={14}/></button></div>}
            {calling&&held&&<div className="meeting-room-onhold" role="status">{tr('On hold','قيد الانتظار')}</div>}
            {calling&&camPreview&&<div className="meeting-room-campreview" role="group" aria-label={tr('Camera preview','معاينة الكاميرا')}><video ref={camVideo} autoPlay playsInline muted/><select aria-label={tr('Camera','الكاميرا')} value={camId} onChange={event=>void showCamPreview(event.target.value)}>{deviceControls.devices.video.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Camera','الكاميرا')} ${index+1}`}</option>)}</select><div><button type="button" onClick={stopCamPreview}>{tr('Cancel','إلغاء')}</button><button type="button" className="is-accept" onClick={()=>void openCamera()}><Video size={14}/>{tr('Open camera','تشغيل الكاميرا')}</button></div></div>}
            {calling&&mixerOpen&&info?.role==='host'&&<div className="meeting-room-mixer" role="group" aria-label={tr('Mixer input','دخل الميكسر')}><label><span>{tr('Extra audio input (mixer)','دخل صوتي إضافي (ميكسر)')}</span><select value={mixerId} onChange={event=>void startMixer(event.target.value)}><option value="">{tr('Off — microphone only','متوقف — الميكروفون فقط')}</option>{deviceControls.devices.audio.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Input','دخل')} ${index+1}`}</option>)}</select></label><small>{mixerId?tr('The mixer is mixed with your microphone in the call.','الميكسر مدمج مع ميكروفونك في المكالمة.'):tr('Choose the interface your mixer is connected to.','اختر الواجهة التي يتصل بها الميكسر.')}</small></div>}
            {calling&&<div className="meeting-room-call-actions">
              <button type="button" onClick={toggleMute} aria-pressed={muted} aria-label={muted?tr('Unmute','إلغاء الكتم'):tr('Mute','كتم')} title={muted?tr('Unmute','إلغاء الكتم'):tr('Mute','كتم')}>{muted?<MicOff size={16}/>:<Mic size={16}/>}</button>
              <button type="button" onClick={toggleCamera} aria-pressed={cameraOff} aria-label={cameraOff?tr('Open camera','تشغيل الكاميرا'):tr('Close camera','إيقاف الكاميرا')} title={cameraOff?tr('Open camera','تشغيل الكاميرا'):tr('Close camera','إيقاف الكاميرا')}>{cameraOff?<VideoOff size={16}/>:<Video size={16}/>}</button>
              {info?.role==='host'&&<button type="button" onClick={()=>setMixerOpen(open=>!open)} aria-pressed={Boolean(mixerId)} aria-expanded={mixerOpen} aria-label={tr('Mixer input','دخل الميكسر')} title={tr('Mixer input','دخل الميكسر')}><SlidersHorizontal size={16}/></button>}
              <button type="button" onClick={toggleHold} aria-pressed={held} aria-label={held?tr('Resume','استئناف'):tr('Hold call','تعليق المكالمة')} title={held?tr('Resume','استئناف'):tr('Hold call','تعليق المكالمة')}>{held?<Play size={16}/>:<Pause size={16}/>}</button>
              <button type="button" className="is-decline" disabled={ending} onClick={canEnd?endMeeting:hangUp} aria-label={ending?tr('Ending…','جارٍ الإنهاء…'):canEnd?tr('End meeting','إنهاء الاجتماع'):tr('End call','إنهاء المكالمة')} title={canEnd?tr('End meeting','إنهاء الاجتماع'):tr('End call','إنهاء المكالمة')}><PhoneOff size={16}/></button>
            </div>}
            {!calling&&deviceControls.previewing&&<div className="meeting-room-call-actions">
            {(answering?<button type="button" className="is-accept meeting-room-start-call" disabled={deviceControls.busy} onClick={accept} aria-label={tr('Join call','انضم إلى المكالمة')} title={tr('Join call','انضم إلى المكالمة')}>{deviceControls.previewKind==='video'?<Video size={16}/>:<Phone size={16}/>}<span>{tr('Join call','انضم إلى المكالمة')}</span></button>:info?.role==='host'?<button type="button" className="is-accept meeting-room-start-call" disabled={!canStartMeetingCall(info)||deviceControls.busy||Boolean(incoming)} onClick={()=>startCall(deviceControls.previewKind)} aria-label={deviceControls.previewKind==='video'?tr('Start video call','بدء مكالمة مرئية'):tr('Start voice call','بدء مكالمة صوتية')} title={deviceControls.previewKind==='video'?tr('Start video call','بدء مكالمة مرئية'):tr('Start voice call','بدء مكالمة صوتية')}>{deviceControls.previewKind==='video'?<Video size={16}/>:<Phone size={16}/>}</button>:null)}
            </div>}
          </div>

          {!calling&&canEnd&&<button type="button" className="is-decline meeting-room-end" disabled={ending} onClick={endMeeting}><PhoneOff size={16}/>{ending?tr('Ending…','جارٍ الإنهاء…'):tr('End meeting','إنهاء الاجتماع')}</button>}
          {canEnd&&<small className="meeting-room-end-hint">{tr('Ending the meeting removes this appointment from the calendar.','إنهاء الاجتماع يزيل هذا الموعد من التقويم.')}</small>}
        </section>
        <MeetingChat messages={messages} role={info?.role} ready={Boolean(info)} text={text} onTextChange={setText} onSend={submit} onEdit={editMessage} onSeen={markSeen} sending={sending} ar={ar}/>
      </div>
  </>;
  return <section className={embedded?'meeting-room-embedded':'meeting-room-panel'} aria-label={tr('Chat and calls','الدردشة والمكالمات')} dir={ar?'rtl':'ltr'}>{content}{booking&&<BookMeetingDialog request={request} token={token} ar={ar} onClose={()=>setBooking(false)}/>}</section>;
}
