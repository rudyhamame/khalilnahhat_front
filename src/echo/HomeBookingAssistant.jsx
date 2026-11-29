import {applicableReviewAtoms,manualBookingFieldHref} from '../lib/bookingAtomReview';
import {useTree} from '../lib/tree';
import useBookingAtomReview from './useBookingAtomReview';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {eventTypeLabel} from '../lib/eventTypeLabel';
import {ArrowDownToLine,LoaderCircle,Sparkles,MessageCircle,CalendarDays,Disc3,Boxes,UserRound,Images,StickyNote,Check,ArrowUpRight,ClipboardList,Trash2,X,Minimize2,Maximize2,Network} from 'lucide-react';
import {EventOrderAside} from './EventOrderProvider';
import {useEventOrder} from './eventOrderContext';
import useEquipmentChanges from './useEquipmentChanges';
import useChangeHighlight from './useChangeHighlight';
import BookingDetailsDialog from './BookingDetailsDialog';
import {numberedRentalCatalog} from '../lib/numberedRentalCatalog';
import {AtomGroups,sectionLines} from './bookingReview';
import {useConceptMapDefaults} from './conceptMapDefaults';
import {activeGoals} from '../lib/bookingGoals';
import {missingOrderFields} from '../lib/eventOrderCore.mjs';
import {useConceptMapNavigation} from './useConceptMapNavigation';
import './glowCards.css';
import './homeBookingAssistant.css';
import {isPending,stagedFile} from '../lib/pendingFiles';

// One icon per booking section id.
const icons={contact:UserRound,event:CalendarDays,music:Disc3,rentals:Boxes,additional:StickyNote};
// Line shape between a section box and its group/atom boxes: from x0 to x1.
function branchLines(shape,x0,y,x1,ys){
 const xm=(x0+x1)/2;
 return [...ys.map(ty=>({d:shape==='elbow'?`M ${x0} ${y} H ${xm} V ${ty} H ${x1}`:shape==='straight'?`M ${x0} ${y} L ${x1} ${ty}`:`M ${x0} ${y} C ${xm} ${y}, ${xm} ${ty}, ${x1} ${ty}`})),...ys.map(ty=>({dot:ty}))];
}
// Where the root and the five section branches sit. A branch block is 645 wide: section box 195, gap 80, group boxes 370.
const BRANCH_W=645;
function mapLayout(layout,heights){
 if(layout==='tree'||layout==='mirror'){
  let top=12;const ys=heights.map(height=>{const y=top;top+=height+46;return y;}),height=Math.max(300,top-34),left=layout==='mirror';
  return {width:1000,height,root:{x:left?805:25,y:height/2-75},items:ys.map(y=>({x:left?25:330,y,side:left?'left':'right'}))};
 }
 // Around the stem / fish net: the root is in the middle and branches grow on both sides of it.
 const cx=890,right=cx+220,left=cx-220-BRANCH_W,items=[];
 if(layout==='around'){
  const tops={left:12,right:12};
  heights.forEach((height,index)=>{const side=index%2?'left':'right';items.push({x:side==='right'?right:left,y:tops[side],side});tops[side]+=height+46;});
  const height=Math.max(300,Math.max(tops.left,tops.right)-34);
  return {width:1780,height,root:{x:cx-85,y:height/2-75},items};
 }
 // Fish net: branches zig-zag from side to side, each starting halfway down the previous one, and neighbours are cross-linked.
 let y=12;
 heights.forEach((height,index)=>{const side=index%2?'left':'right';items.push({x:side==='right'?right:left,y,side});y+=height/2+46;});
 const height=Math.max(300,Math.max(...items.map((item,index)=>item.y+heights[index]))+12);
 return {width:1780,height,root:{x:cx-85,y:height/2-75},items};
}
const anchors=item=>item.side==='right'?{near:item.x,far:item.x+195,group:item.x+275}:{near:item.x+BRANCH_W,far:item.x+450,group:item.x+370};
export function BookingConceptMap({order,ar,onSelect,review,toolbarExtra=null}){
 const changed=useEquipmentChanges();
 const tr=(en,arabic)=>ar?arabic:en,rentalData=useTree(),rentals=numberedRentalCatalog(rentalData.catalog,rentalData.equipment);
 const goals=activeGoals(); // only the sections whose service is in the catalogue
 const surface=useRef(null),viewport=useRef(null),frame=useRef(null),graph=useRef(null),[fit,setFit]=useState(1),[zoom,setZoom]=useState(null),[targets,setTargets]=useState([]),[rowHeights,setRowHeights]=useState(()=>goals.map(()=>112));
 const defaults=useConceptMapDefaults(),{layout,shape,format}=defaults,geometry=mapLayout(layout,rowHeights),graphHeight=geometry.height,graphWidth=geometry.width;
 useLayoutEffect(()=>{
  const nodes=[...graph.current.querySelectorAll('.echo-map-branch')];
  const update=()=>{const heights=nodes.map(node=>Math.max(112,node.offsetHeight));setRowHeights(previous=>heights.every((height,index)=>height===previous[index])?previous:heights);};
  const observer=new ResizeObserver(update);nodes.forEach(node=>observer.observe(node));update();return()=>observer.disconnect();
 },[]);
 useEffect(()=>{const element=surface.current?.querySelector('.echo-booking-map');if(!element)return;const update=()=>setFit(Math.max(.01,Math.min(1,(element.clientWidth-48)/graphWidth,(element.clientHeight-48)/graphHeight)));const observer=new ResizeObserver(update);observer.observe(element);update();return()=>observer.disconnect();},[graphHeight,graphWidth]);
 // Where each group/atom box starts, so every branch line can end at its box.
 useLayoutEffect(()=>{
  const next=[...graph.current.querySelectorAll('.echo-map-branch')].map(node=>[...node.querySelectorAll('.echo-map-values')].map(box=>box.offsetTop+22));
  setTargets(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
 });
 const scale=zoom??fit;
 // When Echo changes the draft: zoom the map to the changed branch, pan it to the centre and make its values glow.
 const fitRef=useRef(fit);fitRef.current=fit;
 useChangeHighlight({rootRef:graph,changed,flashClass:'echo-map-flash',delay:250,
  decorate:rows=>rows[0]?.closest('.echo-map-branch')?.classList.add('echo-map-flash'),
  reveal:rows=>{
   const view=viewport.current,branch=rows[0].closest('.echo-map-branch');if(!view||!branch)return undefined;
   const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
   setZoom(Math.max(fitRef.current,Math.min(1,(view.clientWidth-24)/Math.max(1,branch.offsetWidth))));
   // Wait for the zoom to settle, then pan the changed branch to the centre; the glow starts when the pan does.
   return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const box=view.getBoundingClientRect(),target=branch.getBoundingClientRect();
    view.scrollBy({left:target.left+target.width/2-(box.left+box.width/2),top:target.top+target.height/2-(box.top+box.height/2),behavior:reduce?'instant':'smooth'});
    resolve();
   })));
  }});
 const {zoomTo,panning,onClickCapture}=useConceptMapNavigation({viewport,frame,scale,onZoom:setZoom,minScale:Math.min(.1,fit)});
 return <div className="echo-map-surface" ref={surface}><div className="echo-map-zoom" role="group" aria-label={tr('Concept map zoom','تكبير خريطة المفاهيم')}><button type="button" aria-label={tr('Zoom out','تصغير')} onClick={()=>zoomTo(scale/1.2)}>−</button><output>{Math.round(scale*100)}%</output><button type="button" aria-label={tr('Zoom in','تكبير')} onClick={()=>zoomTo(scale*1.2)}>+</button><button type="button" onClick={()=>{viewport.current.scrollTo(0,0);setZoom(null);}}>{tr('Fit','ملاءمة')}</button>{toolbarExtra}</div><div ref={viewport} className={`echo-booking-map${panning?' is-panning':''}`} onClickCapture={onClickCapture} tabIndex={0} aria-label={tr('Booking concept map. Drag to pan, scroll to zoom, or pinch with two fingers. Select a concept to work on it.','خريطة مفاهيم الحجز. اسحب للتحريك واستخدم العجلة أو إصبعين للتكبير. اختر مفهوماً للعمل عليه.')}>
  <div className="echo-map-canvas" style={{width:`max(100%, ${graphWidth*scale+48}px)`,height:`max(100%, ${graphHeight*scale+48}px)`}}><div ref={frame} className="echo-map-size" style={{width:graphWidth*scale,height:graphHeight*scale}}><div ref={graph} className="echo-booking-graph" style={{width:graphWidth,height:graphHeight,transform:`scale(${scale})`}} dir="ltr">
   <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} aria-hidden="true">{goals.map((goal,index)=>{
    const item=geometry.items[index];if(!item)return null;
    const at=anchors(item),y=item.y+56,dir=item.side==='right'?1:-1,rootX=item.side==='right'?geometry.root.x+170:geometry.root.x,rootY=geometry.root.y+75;
    const ys=(targets[index]?.length?targets[index]:[56]).map(offset=>item.y+offset);
    return <g key={goal.id} style={{'--goal-color':`var(--goal-${index})`}}><path d={`M ${rootX} ${rootY} C ${rootX+65*dir} ${rootY}, ${at.near-70*dir} ${y}, ${at.near} ${y}`}/>
     {branchLines(shape,at.far,y,at.group,ys).map((line,key)=>line.dot?<circle key={key} cx={at.group} cy={line.dot} r="3"/>:<path key={key} d={line.d}/>)}
     {layout==='net'&&[1,2].map(step=>{const other=geometry.items[index+step];if(!other)return null;const to=anchors(other);return <path key={step} d={`M ${at.near} ${y} L ${to.near} ${other.y+56}`} style={{opacity:.3}}/>;})}
     <circle cx={at.near} cy={y} r="4"/></g>;})}</svg>
   <div className="echo-map-root" style={{left:geometry.root.x,top:geometry.root.y}}><Sparkles size={23}/><span>ECHO / {tr('CURRENT DRAFT','المسودة الحالية')}</span><strong>{eventTypeLabel(order.event?.type,ar)||tr('Your event','فعاليتك')}</strong><small>{order.event?.date||tr('Date to be decided','الموعد لم يُحدّد بعد')}</small></div>
   {goals.map((goal,index)=>{
    const {progress,lines}=sectionLines(order,goal,ar,rentals,rentalData.loading),Icon=icons[goal.id]||ClipboardList;
    return <div key={goal.id} className="echo-map-branch" data-side={geometry.items[index]?.side} style={{left:geometry.items[index]?.x,top:geometry.items[index]?.y,'--goal-color':`var(--goal-${index})`}}>
     <button type="button" className="echo-map-concept" onClick={()=>onSelect(goal.id)}><Icon size={18}/><strong>{ar?goal.ar:goal.title}</strong><span>{progress.missing.length?`${progress.missing.length} ${tr('to complete','متبقي')}`:tr('Ready to review','جاهز للمراجعة')}<ArrowUpRight size={13}/></span></button>
     <div className="echo-map-groups" dir={ar?'rtl':'ltr'}>
      {format==='single'?<div className="echo-map-values" onClick={()=>onSelect(goal.id)} aria-label={tr(`Work on ${goal.title}`,`العمل على ${goal.ar}`)}><AtomGroups lines={lines} progress={progress} tr={tr} review={review}/></div>
      :<AtomGroups lines={lines} progress={progress} tr={tr} review={review} atoms={format==='atoms'} wrap={(node,group,key)=><div className="echo-map-values" data-group={['entered','attention','optional'][group]} key={key} onClick={()=>onSelect(goal.id)} aria-label={tr(`Work on ${goal.title}`,`العمل على ${goal.ar}`)}>{node}</div>}/>}
     </div>
    </div>;
   })}
  </div></div></div>
 </div></div>;
}
// Photos and documents wait in this browser's file store until the booking is submitted. List the ones whose file is gone, so the client sees it before submitting.
function useMissingStagedFiles(order){
 const staged=[...(order.references?.photos||[]),...(order.references?.files||[])].filter(isPending),key=staged.map(item=>item.sha256).join(',');
 const [missing,setMissing]=useState([]);
 useEffect(()=>{let alive=true;Promise.all(staged.map(async item=>(await stagedFile(item.sha256))?null:item.name||'file')).then(names=>{if(alive)setMissing(names.filter(Boolean));});return()=>{alive=false;};},[key]);// eslint-disable-line react-hooks/exhaustive-deps
 return missing;
}
// Arriving from creating the account (/echo-ai?send=1): the booking is sent straight away, so Echo's opening summary request is skipped once (it would only keep Echo busy and cost an AI call).
if(typeof window!=='undefined')window.__echoSendFlow=new URLSearchParams(window.location.search).has('send');
export default function HomeBookingAssistant({lang,user,token,auth,overlay=false}){
 const changed=useEquipmentChanges();
 const ctx=useEventOrder(),ar=lang.lang==='ar',tr=(en,arabic)=>ar?arabic:en;
 const {catalog,equipment:catalogEquipment,loading:catalogLoading}=useTree();
 const goals=activeGoals();
 const [tab,setTab]=useState('chat'),[narrow,setNarrow]=useState(()=>window.matchMedia?.('(max-width:1000px)').matches||false); // narrow screens show one card at a time, picked by tabs
 useEffect(()=>{const query=window.matchMedia('(max-width:1000px)'),change=()=>setNarrow(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
 const [min,setMin]=useState({chat:false,map:false,review:false}),flip=key=>setMin(current=>({...current,[key]:!current[key]})),[goal,setGoal]=useState('event'),[view,setView]=useState('conversation'),[busy,setBusy]=useState(false);
 const overlayRoot=useRef(null),[closing,setClosing]=useState(false),[closeError,setCloseError]=useState('');
 useEffect(()=>{if(overlay)overlayRoot.current?.querySelector('.ea-overlay-close')?.focus({preventScroll:true});},[overlay]);
 const closeOverlay=async()=>{
  if(closing)return;setClosing(true);setCloseError('');
  try{await ctx.flushConversation?.({waitForEcho:true});window.location.assign('/booking');}
  catch(problem){setCloseError(problem.message||tr('The conversation could not be saved. Retry before closing.','تعذر حفظ المحادثة. أعد المحاولة قبل الإغلاق.'));setClosing(false);}
 };

 useEffect(()=>{
  const review=()=>setView('conversation'),conversation=()=>setView('conversation');
  window.addEventListener('echo:booking-review',review);window.addEventListener('echo:booking-form-show',review);window.addEventListener('echo:assistant-conversation',conversation);
  return()=>{window.removeEventListener('echo:booking-review',review);window.removeEventListener('echo:booking-form-show',review);window.removeEventListener('echo:assistant-conversation',conversation);};
 },[]);
 // When Echo updates the draft, scroll Booking review to the changed values and make them glow.
 // Back from creating the account (/echo-ai?send=1): the signed-in client lands on the review & send dialog once the draft is ready.
 useEffect(()=>{if(!ctx.user||!ctx.token||!ctx.draftEditable||!new URLSearchParams(window.location.search).has('send'))return;window.history.replaceState(null,'',window.location.pathname+window.location.hash);/* the account was created from the personal info entered before verification: bring it into the booking first, so nothing is lost or asked again */setResumedSend(true);(async()=>{if(!ctx.getOrder?.().accountDetailsImported){try{await ctx.importAccountDetails?.();}catch{/* the review lists whatever is still missing */}}setView('details');})();},[ctx.user,ctx.token,ctx.draftEditable]);
 const steps=useRef(null);
 useChangeHighlight({rootRef:steps,changed,flashClass:'ea-flash',delay:150,reveal:(rows,list)=>{
  const box=list.getBoundingClientRect(),first=rows[0].getBoundingClientRect();
  list.scrollTo({top:Math.max(0,list.scrollTop+first.top-box.top-box.height/3),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }});
 const [silent,setSilent]=useState(false);
 const select=(id,quiet=false)=>{if(busy)return;setSilent(quiet);setGoal(id);setView('conversation');ctx.openAssistant({source:'goal'});};
 const selected=goals.find(item=>item.id===goal);
 const missing=missingOrderFields(ctx.order).length;
 const rentals=numberedRentalCatalog(catalog,catalogEquipment);
 const sections=goals.map(item=>({item,...sectionLines(ctx.order,item,ar,rentals,catalogLoading)}));
 const allAtoms=sections.flatMap(section=>section.lines.flatMap(line=>[line,...(line.items||[])]));
 const atomReview=useBookingAtomReview(ctx.user?.id||ctx.user?._id,ctx.draftId,allAtoms,!catalogLoading);
 const askForAlternative=line=>{
  setTab('chat'); // the answer arrives in the conversation
  const section=sections.find(section=>section.lines.some(row=>row.key===line.key||row.items?.some(item=>item.key===line.key)));
  if(section)select(section.item.id,true);
  window.dispatchEvent(new CustomEvent('echo:booking-atom-correction',{detail:{path:line.reviewPath||line.key,label:line.label,atomKey:line.key}}));
 };
 const missingFiles=useMissingStagedFiles(ctx.order);
 const [resumedSend,setResumedSend]=useState(false);// set when the client comes back from creating the account: the entries were already confirmed before the account step
 // A signed-in client's account details come into the booking by themselves (once per draft), so Personal info is never left "Not set yet".
 const autoImported=useRef('');
 useEffect(()=>{
  if(!ctx.user||!ctx.token||!ctx.draftEditable||!ctx.cloudReady||ctx.order.accountDetailsImported||autoImported.current===ctx.draftId)return;
  autoImported.current=ctx.draftId;
  Promise.resolve(ctx.importAccountDetails?.()).catch(()=>false).then(done=>{if(!done)autoImported.current='';});// retry on the next change if it could not run yet
 },[ctx.user,ctx.token,ctx.draftEditable,ctx.cloudReady,ctx.draftId,ctx.order.accountDetailsImported]);
 const [importingAccount,setImportingAccount]=useState(false),[accountImportError,setAccountImportError]=useState('');
 const getAccountDetails=async()=>{
  if(importingAccount)return;setImportingAccount(true);setAccountImportError('');
  try{if(!await ctx.importAccountDetails?.())throw Error(tr('Account details could not be imported. Please try again.','تعذر استيراد معلومات الحساب. حاول مرة أخرى.'));}
  catch(error){setAccountImportError(error.message);}
  finally{setImportingAccount(false);}
 };
 const review={stateFor:atomReview.stateFor,disabled:busy||!ctx.draftEditable,onReview:(line,confirmed)=>{
  if(busy||!ctx.draftEditable||line.empty)return;
  atomReview.review(line,confirmed);
  if(!confirmed)askForAlternative(line);
 },onEdit:line=>{
  if(busy||!ctx.draftEditable)return;
  atomReview.edit(line);
  // Echo asks in the conversation first (with an "Edit manually" link), even when the AI is off; empty atoms still open the Booking page.
  if(line.empty)window.location.assign(manualBookingFieldHref(line.reviewPath||line.key,ctx.signedIn));
  else askForAlternative(line);
 }};
 const unconfirmed=applicableReviewAtoms(allAtoms).filter(line=>atomReview.stateFor(line)!=='confirmed').length;
 const atomsConfirmed=missing===0&&unconfirmed===0&&!catalogLoading;
 const saveText=ctx.saveState==='account-saved'?tr('Saved to your account','محفوظ في حسابك'):ctx.saveState==='pending'?tr('Saving changes…','جارٍ الحفظ…'):tr('Draft in progress','المسودة قيد الإعداد');
 return <section ref={overlayRoot} id="echo-ai" className={`echo-section home-booking-assistant ea${overlay?' ea-overlay':''}`} aria-label="Echo AI" dir={ar?'rtl':'ltr'} onKeyDown={event=>{if(overlay&&event.key==='Escape'&&!event.defaultPrevented){event.preventDefault();void closeOverlay();}}}>
  <div className="ea-board" data-tab={tab} style={{gridTemplateColumns:[['chat','1.15fr'],['map','1.1fr'],['review','1.4fr']].map(([key,size])=>min[key]?'minmax(56px,0fr)':`minmax(0,${size})`).join(' ')}}>
   {view==='details'&&<BookingDetailsDialog autoSubmit atomsConfirmed={atomsConfirmed||resumedSend} lang={lang} user={ctx.user} isSessionReady={ctx.isSessionReady} onCreateServiceRequest={ctx.onCreateServiceRequest} initialEvent={{eventDate:ctx.order.event?.date||'',startTime:ctx.order.event?.startTime||'',endTime:ctx.order.event?.endTime||''}} onClose={()=>setView('conversation')}/>}
   <article className="ea-card ea-card--toolbar" data-tone="0" aria-label={tr('Toolbar','شريط الأدوات')}>
    <div className="ea-brand"><span className="ea-vinyl" aria-hidden="true"/><strong>ECHO <span>AI</span></strong><small>{saveText}</small></div>
    <p className="ea-working"><span>{tr('Working on','نعمل على')}</span><strong>{ar?selected.ar:selected.title}</strong></p>
    {overlay&&<button type="button" className="ea-overlay-close" aria-label={tr('Close Echo AI','إغلاق إيكو AI')} title={tr('Close Echo AI','إغلاق إيكو AI')} disabled={closing} onClick={closeOverlay}><X size={20} aria-hidden="true"/></button>}
    {closeError&&<p className="ea-overlay-error" role="alert">{closeError}</p>}
   </article>
   <div className="ea-tabs" role="tablist" aria-label={tr('Echo AI sections','أقسام إيكو AI')}>{[['chat',MessageCircle,tr('Conversation','المحادثة')],['map',Network,tr('Concept map','خريطة المفاهيم')],['review',ClipboardList,tr('Booking review','مراجعة الحجز')]].map(([key,Icon,label])=><button type="button" role="tab" key={key} id={`ea-tab-${key}`} aria-selected={tab===key} onClick={()=>setTab(key)}><Icon size={15} aria-hidden="true"/><span>{label}</span></button>)}</div>
   <article className={`ea-card ea-card--chat${min.chat&&!narrow?' is-min':''}`} data-tone="3" aria-label={tr('Conversation','المحادثة')}>
    <header className="ea-card-head"><MessageCircle className="ea-card-icon" aria-hidden="true"/><div><h3>{tr('Conversation','المحادثة')}</h3><p>{tr('Tell Echo about your event','أخبر إيكو عن فعاليتك')}</p></div><button type="button" className="ea-min" aria-expanded={!min.chat} aria-label={min.chat?tr('Expand Conversation','توسيع المحادثة'):tr('Minimize Conversation','تصغير المحادثة')} title={min.chat?tr('Expand','توسيع'):tr('Minimize','تصغير')} onClick={()=>flip('chat')}>{min.chat?<Maximize2 size={15} aria-hidden="true"/>:<Minimize2 size={15} aria-hidden="true"/>}</button></header>
    <div className="ea-card-body"><div className="echo-ai-conversation-host"><EventOrderAside ar={ar} user={user} token={token} auth={auth} workspace selectedGoal={goal} silentGoal={silent} view={view} onConversation={()=>setView('conversation')} onBusyChange={setBusy}/></div></div>
   </article>
   <article className={`ea-card ea-card--map${min.map&&!narrow?' is-min':''}`} data-tone="2" aria-label={tr('Concept map','خريطة المفاهيم')}>
    <div className="ea-card-body"><BookingConceptMap order={ctx.order} ar={ar} onSelect={select} review={{stateFor:atomReview.stateFor}} toolbarExtra={<button type="button" className="ea-min" aria-expanded={!min.map} aria-label={min.map?tr('Expand Concept map','توسيع خريطة المفاهيم'):tr('Minimize Concept map','تصغير خريطة المفاهيم')} title={min.map?tr('Expand','توسيع'):tr('Minimize','تصغير')} onClick={()=>flip('map')}>{min.map?<Maximize2 size={15} aria-hidden="true"/>:<Minimize2 size={15} aria-hidden="true"/>}</button>}/></div>
   </article>
   <article className={`ea-card ea-card--review${min.review&&!narrow?' is-min':''}`} data-tone="4" aria-label={tr('Booking review','مراجعة الحجز')}>
    <header className="ea-card-head"><ClipboardList className="ea-card-icon" aria-hidden="true"/><div><h3>{tr('Booking review','مراجعة الحجز')}</h3><p>{eventTypeLabel(ctx.order.event?.type,ar)||tr('Let’s plan your event','لنخطط لفعاليتك')}</p></div><button type="button" className="ea-delete" aria-label={tr('Delete draft','حذف المسودة')} title={tr('Delete draft','حذف المسودة')} disabled={ctx.clearing||(ctx.signedIn&&!ctx.cloudReady)} onClick={()=>{if(window.confirm(tr('Delete this draft? This cannot be undone.','حذف هذه المسودة؟ لا يمكن التراجع.')))void ctx.clear(true);}}><Trash2 size={16} aria-hidden="true"/></button><button type="button" className="ea-min" aria-expanded={!min.review} aria-label={min.review?tr('Expand Booking review','توسيع مراجعة الحجز'):tr('Minimize Booking review','تصغير مراجعة الحجز')} title={min.review?tr('Expand','توسيع'):tr('Minimize','تصغير')} onClick={()=>flip('review')}>{min.review?<Maximize2 size={15} aria-hidden="true"/>:<Minimize2 size={15} aria-hidden="true"/>}</button></header>
    <div className="ea-card-body ea-review">
     <ol className="ea-steps" ref={steps}>{sections.map(({item,progress,lines},index)=>{const Icon=icons[goal.id]||ClipboardList;return <li key={item.id}>
      <button type="button" aria-current={goal===item.id?'step':undefined} disabled={busy} onClick={()=>select(item.id,true)}>
       <span className="ea-step-icon" data-done={progress.complete?'':undefined}>{progress.complete?<Check size={15} aria-hidden="true"/>:<Icon size={15} aria-hidden="true"/>}</span>
       <span className="ea-step-text"><strong><i className="ea-step-no" aria-hidden="true">{String(index+1).padStart(2,'0')}</i>{ar?item.ar:item.title}</strong>
       </span>
      </button>
      {item.id==='contact'&&ctx.signedIn&&!ctx.pendingRequest&&<section className="ea-account-import" aria-label={tr('Import personal information','استيراد المعلومات الشخصية')} aria-busy={importingAccount} data-imported={ctx.order.accountDetailsImported||undefined}><div className="ea-account-import-copy"><span className="ea-account-import-icon"><UserRound size={18} aria-hidden="true"/></span><div><strong>{tr('Your account details','معلومات حسابك')}</strong><small>{ctx.order.accountDetailsImported?tr('Added from Personal info. Import again to refresh.','أُضيفت من المعلومات الشخصية. أعد الاستيراد للتحديث.'):tr('Fill this section from Personal info in your dashboard.','املأ هذا القسم من المعلومات الشخصية في لوحة حسابك.')}</small></div></div><button type="button" disabled={importingAccount||busy||!ctx.draftEditable} onClick={getAccountDetails}>{importingAccount?<LoaderCircle size={15} className="ea-account-import-spinner" aria-hidden="true"/>:<ArrowDownToLine size={12} aria-hidden="true"/>}{importingAccount?tr('Getting details…','جارٍ جلب المعلومات…'):ctx.order.accountDetailsImported?tr('Refresh details','تحديث المعلومات'):tr('Get from account','جلب من الحساب')}</button>{accountImportError&&<p role="alert">{accountImportError} <a href="/dashboard/profile">{tr('Edit Personal info','تعديل المعلومات الشخصية')}</a></p>}</section>}
      <span className="ea-step-text ea-step-details"><AtomGroups lines={lines} progress={progress} tr={tr} review={review}/></span>
     </li>;})}</ol>
     <div className="ea-actions">
      <button type="button" className="ea-primary" disabled={!atomsConfirmed||busy||!ctx.draftEditable||missingFiles.length>0} onClick={async()=>{if(!atomsConfirmed||missingFiles.length)return;if(!ctx.user||!ctx.token){/* a visitor creates the account on the login page's special form, with the draft saved first */try{await ctx.save?.(ctx.getOrder());}catch{/* the draft is also autosaved */}try{localStorage.setItem('khalil-auth-return','/echo-ai?send=1');}catch{/* optional */}window.location.assign('/login?booking=1');return;}ctx.reviewDraft();/* reviewDraft fires "booking-review" next frame, which resets the view to the conversation; show the review screen after it */requestAnimationFrame(()=>requestAnimationFrame(()=>setView('details')));}}>{ctx.user&&ctx.token?tr('Submit booking','إرسال الحجز'):tr('Create account & submit','أنشئ حسابك وأرسل')}<ArrowUpRight size={16} aria-hidden="true"/></button>
      <small role="status">{ctx.pendingRequest?<>{tr('Your booking request is already sent and being handled. ','طلب حجزك أُرسل بالفعل وهو قيد المعالجة. ')}<a href="/dashboard/bookings">{tr('Follow it in your dashboard','تابعه في لوحة التحكم')}</a></>:missingFiles.length?tr(`“${missingFiles[0]}”${missingFiles.length>1?` and ${missingFiles.length-1} more`:''} is no longer stored in this browser. Remove it and add it again in Inspiration photos or Event documents.`,`«${missingFiles[0]}»${missingFiles.length>1?` و${missingFiles.length-1} أخرى`:''} لم يعد محفوظاً في هذا المتصفح. احذفه وأضفه من جديد في صور الإلهام أو مستندات الفعالية.`):['conflict','delete-conflict'].includes(ctx.saveState)?<>{tr('This draft was changed in another tab or device. ','تم تغيير هذه المسودة في تبويب أو جهاز آخر. ')}<button type="button" className="ea-reload-draft" onClick={()=>window.location.reload()}>{tr('Reload to continue','أعد التحميل للمتابعة')}</button></>:missing?tr(`${missing} required details left`,`${missing} تفاصيل مطلوبة متبقية`):unconfirmed?tr(`Confirm ${unconfirmed} entered entries before submitting.`,`أكّد ${unconfirmed} معلومة مُدخلة قبل الإرسال.`):busy?tr('Echo is still working. You can submit in a moment.','إيكو لا يزال يعمل. يمكنك الإرسال بعد لحظات.'):!ctx.draftEditable?tr('Saving your draft. You can submit in a moment.','جارٍ حفظ مسودتك. يمكنك الإرسال بعد لحظات.'):tr('All entries confirmed. Ready to submit.','تم تأكيد جميع المعلومات. الحجز جاهز للإرسال.')}</small>
     </div>
    </div>
   </article>
  </div>
 </section>;
}
