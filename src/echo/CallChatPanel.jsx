import {useCallback,useEffect,useRef,useState} from 'react';
import {Mic,MicOff,Phone,PhoneOff,Video,VideoOff,X} from 'lucide-react';
import {apiRequest} from '../lib/api';
import {mergeMeetingMessages} from '../lib/meetingChat';
import MeetingChat from './MeetingChat';
import './meetingRoom.css';
import BookMeetingDialog from './BookMeetingDialog';
import MicMeter from './MicMeter';
import {useMeetingDevices} from './useMeetingDevices';

// Online meeting between the client and Khalil: chat, voice call and video call (WebRTC, signalled through the server).
export default function CallChatPanel({meetingId,bookingId,request,token,ar=false,onClose,onEnded,embedded=true}){
  const [booking,setBooking]=useState(false),[booked,setBooked]=useState(null),[now,setNow]=useState(()=>Date.now());
  // A countdown in the header during the last 30 minutes before the appointment starts.
  const appointmentStart=booked?.start||(!bookingId?info?.meeting?.start:null),untilStart=appointmentStart?new Date(appointmentStart).getTime()-now:null;
  useEffect(()=>{if(!appointmentStart)return;const timer=setInterval(()=>setNow(Date.now()),untilStart!==null&&untilStart<=31*60000?1000:15000);return()=>clearInterval(timer);},[appointmentStart,untilStart!==null&&untilStart<=31*60000]);
  const countdown=untilStart!==null&&untilStart>0&&untilStart<=30*60000?`${String(Math.floor(untilStart/60000)).padStart(2,'0')}:${String(Math.floor(untilStart/1000)%60).padStart(2,'0')}`:'';
  useEffect(()=>{if(!bookingId||booking)return;let alive=true;apiRequest('/meetings/mine',{token}).then(result=>{if(alive)setBooked((result.items||[]).find(item=>item.bookingRequestId===bookingId&&new Date(item.start)>new Date())||null);}).catch(()=>{});return()=>{alive=false;};},[bookingId,token,booking]);
  const tr=(en,arabic)=>ar?arabic:en;
  const base=bookingId?`/bookings/${encodeURIComponent(bookingId)}/room`:`/meetings/${meetingId}/room`;
  const [info,setInfo]=useState(null),[error,setError]=useState(''),[peerOnline,setPeerOnline]=useState(false);
  const [messages,setMessages]=useState([]),[text,setText]=useState(''),[sending,setSending]=useState(false);
  const seenPending=useRef(new Set());
  const [call,setCall]=useState({state:'idle',kind:'voice'}),[incoming,setIncoming]=useState(null),[notice,setNotice]=useState(''),[clientJoined,setClientJoined]=useState(false),[ending,setEnding]=useState(false);
  const [muted,setMuted]=useState(false),[cameraOff,setCameraOff]=useState(false);
  const pc=useRef(null),local=useRef(null),pendingCandidates=useRef([]),cursors=useRef({signal:0,message:0});
  const remoteVideo=useRef(null),localVideo=useRef(null),infoRef=useRef(null),incomingRef=useRef(null),callRef=useRef(call);
  callRef.current=call;incomingRef.current=incoming;infoRef.current=info;
  const deviceControls=useMeetingDevices({streamRef:local,peerRef:pc,ar});
  const resetDevices=deviceControls.reset;

  const send=useCallback((type,data)=>apiRequest(`${base}/signal`,{method:'POST',token,body:{type,data}}).catch(()=>{}),[base,token]);
  const cleanup=useCallback(()=>{
    pc.current?.close();pc.current=null;pendingCandidates.current=[];
    resetDevices();
    if(remoteVideo.current)remoteVideo.current.srcObject=null;if(localVideo.current)localVideo.current.srcObject=null;
    setMuted(false);setCameraOff(false);setCall({state:'idle',kind:'voice'});
  },[resetDevices]);
  const media=deviceControls.getMedia;
  const connection=kind=>{
    const peer=new RTCPeerConnection({iceServers:infoRef.current?.iceServers||[{urls:'stun:stun.l.google.com:19302'}]});
    pc.current=peer;
    local.current?.getTracks().forEach(track=>peer.addTrack(track,local.current));
    peer.onicecandidate=event=>{if(event.candidate)send('candidate',event.candidate.toJSON());};
    peer.ontrack=event=>{if(remoteVideo.current&&event.streams[0])remoteVideo.current.srcObject=event.streams[0];};
    peer.onconnectionstatechange=()=>{
      if(peer.connectionState==='connected')setCall({state:'active',kind});
      if(['failed','closed'].includes(peer.connectionState)&&pc.current===peer){cleanup();setNotice(tr('The call ended.','انتهت المكالمة.'));}
    };
    return peer;
  };
  const flushCandidates=async()=>{for(const candidate of pendingCandidates.current.splice(0))await pc.current?.addIceCandidate(candidate).catch(()=>{});};

  const startCall=async kind=>{
    if(!infoRef.current||deviceControls.busy||callRef.current.state!=='idle')return;
    setNotice('');setError('');
    try{
      await media(kind);setCall({state:'calling',kind});
      const peer=connection(kind),offer=await peer.createOffer();await peer.setLocalDescription(offer);
      await send('offer',{sdp:offer.sdp,kind});
    }catch(e){if(e.name==='AbortError')return;cleanup();setError(e.name==='NotSupportedError'?e.message:e.name==='NotAllowedError'?tr('Allow the microphone (and camera) to call.','اسمح بالميكروفون (والكاميرا) للاتصال.'):tr('The call could not start.','تعذر بدء المكالمة.'));}
  };
  const accept=async()=>{
    const offer=incomingRef.current;if(!offer)return;
    setIncoming(null);setNotice('');
    try{
      await media(offer.kind);setCall({state:'connecting',kind:offer.kind});
      const peer=connection(offer.kind);await peer.setRemoteDescription({type:'offer',sdp:offer.sdp});await flushCandidates();
      const answer=await peer.createAnswer();await peer.setLocalDescription(answer);await send('answer',{sdp:answer.sdp});
    }catch(e){if(e.name==='AbortError')return;cleanup();send('decline');setError(e.name==='NotSupportedError'?e.message:e.name==='NotAllowedError'?tr('Allow the microphone (and camera) to answer.','اسمح بالميكروفون (والكاميرا) للرد.'):tr('The call could not connect.','تعذر الاتصال.'));}
  };
  const decline=()=>{setIncoming(null);send('decline');};
  const hangUp=()=>{send('hangup');cleanup();};
  const endMeeting=async()=>{
    if(infoRef.current?.role!=='host'||ending)return;
    setEnding(true);setError('');
    try{await apiRequest(`/meetings/${meetingId}/end`,{method:'POST',token});cleanup();(onEnded||onClose)();}
    catch(failure){setError(failure.message||tr('The meeting could not be ended. Try again.','تعذر إنهاء الاجتماع. حاول مجدداً.'));}
    finally{setEnding(false);}
  };
  const toggleMute=()=>{const track=local.current?.getAudioTracks()[0];if(track){const enabled=!track.enabled;deviceControls.setEnabled('audio',enabled);setMuted(!enabled);}};
  const toggleCamera=()=>{const track=local.current?.getVideoTracks()[0];if(track){const enabled=!track.enabled;deviceControls.setEnabled('video',enabled);setCameraOff(!enabled);}};

  const handleSignal=async signal=>{
    const peer=pc.current;
    if(signal.type==='offer'){if(callRef.current.state==='idle')setIncoming({sdp:signal.data.sdp,kind:signal.data.kind==='video'?'video':'voice'});}
    else if(signal.type==='answer'&&peer&&!peer.currentRemoteDescription){await peer.setRemoteDescription({type:'answer',sdp:signal.data.sdp}).catch(()=>{});await flushCandidates();setCall(current=>({...current,state:'connecting'}));}
    else if(signal.type==='candidate'){if(peer?.remoteDescription)await peer.addIceCandidate(signal.data).catch(()=>{});else pendingCandidates.current.push(signal.data);}
    else if(signal.type==='hangup'){setIncoming(null);if(callRef.current.state!=='idle'){cleanup();setNotice(tr('The other person ended the call.','أنهى الطرف الآخر المكالمة.'));}}
    else if(signal.type==='decline'){cleanup();setNotice(tr('The call was declined.','تم رفض المكالمة.'));}
  };

  useEffect(()=>{let alive=true;apiRequest(base,{token}).then(result=>{if(alive){setInfo(result);setClientJoined(Boolean(result.meeting.clientJoinedAt));}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[base,token]);
  useEffect(()=>{
    if(!info)return undefined;
    let stop=false,timer;
    const poll=async()=>{
      try{
        const result=await apiRequest(`${base}/poll?signal=${cursors.current.signal}&message=${cursors.current.message}`,{token});
        if(stop)return;
        setPeerOnline(result.peerOnline);setClientJoined(Boolean(result.clientJoinedAt));
        cursors.current.message=Math.max(cursors.current.message,result.messageCursor||0,...result.messages.map(item=>item.revision||item.seq));if(result.messages.length)setMessages(current=>mergeMeetingMessages(current,result.messages));
        for(const signal of result.signals){cursors.current.signal=signal.seq;await handleSignal(signal);}
      }catch(e){if(!stop){if([404,410].includes(e.status)){cleanup();setIncoming(null);setPeerOnline(false);setInfo(null);setError(tr('This meeting has ended or is no longer available.','انتهى هذا الاجتماع أو لم يعد متاحاً.'));}else if(/opens|closed/i.test(e.message))setError(e.message);}}
      finally{if(!stop)timer=setTimeout(poll,1000);}
    };
    poll();
    return()=>{stop=true;clearTimeout(timer);};
  // handleSignal reads fresh state through refs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[info,base,token]);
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
  const calling=call.state!=='idle',showVideo=calling&&call.kind==='video';
  const canEnd=!bookingId&&info?.role==='host'&&clientJoined;
  const who=info?(info.role==='host'?info.meeting.clientName||tr('Client','العميل'):'Khalil'):'';
  const content=<>
      <header><div><strong>{bookingId?tr('Meet Echo','قابل إيكو'):tr('Online meeting','اجتماع عبر الإنترنت')}</strong>{bookingId&&request?<small><a href="/dashboard/meetings" className="meeting-room-book" onClick={event=>{event.preventDefault();setBooking(true);}}>{booked?new Date(booked.start).toLocaleString(ar?'ar-CA':'en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'}):tr('Book a meeting','احجز اجتماعاً')}</a></small>:info&&<small>{tr('with','مع')} {who}{!bookingId&&<> · {new Date(info.meeting.start).toLocaleString(ar?'ar-CA':'en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'})}</>}</small>}</div>
        <span className={`meeting-room-presence${peerOnline?' is-on':''}`}><i/>{peerOnline?tr(`${who} is online now`,`${who} متصل الآن`):booked?(countdown?<span className="meeting-room-countdown" role="timer" aria-label={tr('Time until the meeting starts','الوقت المتبقي لبدء الاجتماع')}>{tr('Starts in','يبدأ خلال')} <b>{countdown}</b></span>:<span title={new Date(booked.start).toLocaleString(ar?'ar-CA':'en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'})}>{tr('Appointment booked','تم حجز الموعد')}</span>):bookingId?tr('No appointment booked','لا يوجد موعد محجوز'):tr('Not here yet','لم ينضم بعد')}</span>
        {!calling&&<span className="meeting-room-start"><button type="button" aria-label={tr('Voice call','مكالمة صوتية')} title={tr('Voice call','مكالمة صوتية')} onClick={()=>deviceControls.togglePreview('voice')} disabled={!info||deviceControls.busy||Boolean(incoming)}><Phone size={20} strokeWidth={1.8}/></button><button type="button" aria-label={tr('Video call','مكالمة مرئية')} title={tr('Video call','مكالمة مرئية')} onClick={()=>deviceControls.togglePreview('video')} disabled={!info||deviceControls.busy||Boolean(incoming)}><Video size={20} strokeWidth={1.8}/></button></span>}
        {!embedded&&<button type="button" aria-label={tr('Leave the meeting room','مغادرة الغرفة')} title={tr('Leave','مغادرة')} onClick={()=>{hangUp();onClose();}}><X size={18}/></button>}</header>
      {error&&<p className="meeting-room-error" role="alert">{error}</p>}
      <div className="meeting-room-body">
        <section className="meeting-room-call" aria-label={tr('Call','المكالمة')}>
          <div className={`meeting-room-stage${calling?' is-live':''}`}>
            <video ref={remoteVideo} autoPlay playsInline className={showVideo?'':'is-audio'}/>
            {(showVideo||deviceControls.previewing&&deviceControls.previewKind==='video')&&<video ref={localVideo} autoPlay playsInline muted className={showVideo?'meeting-room-self':'meeting-room-preview'}/>}
            {deviceControls.previewing&&deviceControls.previewKind==='video'&&<span className="meeting-room-preview-label">{tr('Your preview · not shared','معاينتك · غير مشتركة')}</span>}
            {!calling&&!incoming&&deviceControls.previewing&&deviceControls.previewKind==='voice'&&<div className="meeting-room-idle"><Mic size={30} strokeWidth={1.4}/><select className="meeting-room-mic-select" aria-label={tr('Microphone','الميكروفون')} value={deviceControls.selected.audio} disabled={deviceControls.busy} onChange={event=>deviceControls.change('audio',event.target.value)}><option value="">{tr('System default microphone','ميكروفون النظام الافتراضي')}</option>{deviceControls.devices.audio.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Microphone','الميكروفون')} ${index+1}`}</option>)}</select><MicMeter stream={local.current} revision={deviceControls.revision} label={tr('Microphone level','مستوى الميكروفون')}/><p>{tr('Say something to test it · not shared yet','قل شيئاً لاختباره · غير مشترك بعد')}</p></div>}
            {!calling&&!incoming&&!deviceControls.previewing&&<div className="meeting-room-idle"><Phone size={30} strokeWidth={1.4}/><p>{peerOnline?tr('Click the voice or video icon above, choose your devices in the preview, then request the call. Or just chat.','اضغط أيقونة الصوت أو الفيديو أعلاه، اختر أجهزتك في المعاينة، ثم اطلب المكالمة. أو تحدث كتابةً.'):tr('Waiting for the other person. You can chat now and call once they are here.','بانتظار الطرف الآخر. يمكنك الكتابة الآن والاتصال عند حضوره.')}</p></div>}
            {calling&&call.kind==='voice'&&<div className="meeting-room-idle"><Phone size={30} strokeWidth={1.4}/><p>{call.state==='active'?tr('Voice call connected','المكالمة الصوتية متصلة'):tr('Calling…','جارٍ الاتصال…')}</p></div>}
            {incoming&&<div className="meeting-room-incoming" role="alert"><p>{incoming.kind==='video'?tr('Incoming video call','مكالمة مرئية واردة'):tr('Incoming voice call','مكالمة صوتية واردة')}</p><div><button type="button" className="is-accept" disabled={deviceControls.busy} onClick={accept}><Phone size={16}/>{tr('Accept','قبول')}</button><button type="button" className="is-decline" onClick={decline}><PhoneOff size={16}/>{tr('Decline','رفض')}</button></div></div>}
            {!calling&&!incoming&&deviceControls.previewing&&deviceControls.previewKind==='video'&&<div className="meeting-room-preview-devices"><select className="meeting-room-mic-select" aria-label={tr('Camera','الكاميرا')} value={deviceControls.selected.video} disabled={deviceControls.busy} onChange={event=>deviceControls.change('video',event.target.value)}><option value="">{tr('System default camera','كاميرا النظام الافتراضية')}</option>{deviceControls.devices.video.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Camera','الكاميرا')} ${index+1}`}</option>)}</select><select className="meeting-room-mic-select" aria-label={tr('Microphone','الميكروفون')} value={deviceControls.selected.audio} disabled={deviceControls.busy} onChange={event=>deviceControls.change('audio',event.target.value)}><option value="">{tr('System default microphone','ميكروفون النظام الافتراضي')}</option>{deviceControls.devices.audio.map((device,index)=><option key={device.id} value={device.id}>{device.label||`${tr('Microphone','الميكروفون')} ${index+1}`}</option>)}</select></div>}
            {!calling&&deviceControls.previewing&&<button type="button" className="is-accept meeting-room-start-call" disabled={!info||deviceControls.busy||Boolean(incoming)} onClick={()=>startCall(deviceControls.previewKind)}>{deviceControls.previewKind==='video'?<Video size={14}/>:<Phone size={14}/>}{deviceControls.previewKind==='video'?tr('Start video call','بدء مكالمة مرئية'):tr('Start voice call','بدء مكالمة صوتية')}</button>}
          </div>
          {notice&&<p className="meeting-room-notice" role="status">{notice}</p>}

          <div className="meeting-room-controls">
            {calling&&<>
              <button type="button" onClick={toggleMute} aria-pressed={muted} title={muted?tr('Unmute','إلغاء الكتم'):tr('Mute','كتم')}>{muted?<MicOff size={16}/>:<Mic size={16}/>}</button>
              {call.kind==='video'&&<button type="button" onClick={toggleCamera} aria-pressed={cameraOff} title={cameraOff?tr('Camera on','تشغيل الكاميرا'):tr('Camera off','إيقاف الكاميرا')}>{cameraOff?<VideoOff size={16}/>:<Video size={16}/>}</button>}
              <button type="button" className="is-decline" disabled={ending} onClick={canEnd?endMeeting:hangUp}><PhoneOff size={16}/>{ending?tr('Ending…','جارٍ الإنهاء…'):canEnd?tr('End meeting','إنهاء الاجتماع'):tr('End call','إنهاء المكالمة')}</button>
            </>}
          </div>
          {!calling&&canEnd&&<button type="button" className="is-decline meeting-room-end" disabled={ending} onClick={endMeeting}><PhoneOff size={16}/>{ending?tr('Ending…','جارٍ الإنهاء…'):tr('End meeting','إنهاء الاجتماع')}</button>}
          {canEnd&&<small className="meeting-room-end-hint">{tr('Ending the meeting removes this appointment from the calendar.','إنهاء الاجتماع يزيل هذا الموعد من التقويم.')}</small>}
        </section>
        <MeetingChat messages={messages} role={info?.role} ready={Boolean(info)} text={text} onTextChange={setText} onSend={submit} onEdit={editMessage} onSeen={markSeen} sending={sending} ar={ar}/>
      </div>
  </>;
  return <section className={embedded?'meeting-room-embedded':'meeting-room-panel'} aria-label={tr('Chat and calls','الدردشة والمكالمات')} dir={ar?'rtl':'ltr'}>{content}{booking&&<BookMeetingDialog request={request} token={token} ar={ar} onClose={()=>setBooking(false)}/>}</section>;
}
