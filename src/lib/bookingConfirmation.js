import {bookingText,bookingLocale,bookingMoney} from './bookingUiText.js';
import {bookingStatusLabel} from './clientBookingJourney.js';
import {BOOKING_GOALS} from './bookingGoals.js';
import {sectionLines} from './bookingReviewModel.js';
import {bookingFieldValue} from './bookingPresentation.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
// Shared print document for the admin and client booking exports. All booking content is escaped.
const LOGO_PATH='/echo/echo-event-entertainment-transparent.webp';
// The client's uploaded inspiration photos (approved media origins only). They are shown as pictures in the PDF, never as links.
export function bookingPhotos(request){
 const list=request?.order?.references?.photos;
 return (Array.isArray(list)?list:[]).filter(item=>{try{const url=new URL(item?.url);return url.protocol==='https:'&&(url.hostname==='res.cloudinary.com'||(url.hostname==='vps-ba7fb4cb.vps.ovh.ca'&&url.pathname.startsWith('/khalil-media/')));}catch{return false;}});
}
// A downsized copy for print (a 900 px wide JPEG), so the PDF stays light.
export const printablePhotoUrl=url=>String(url).replace('/upload/','/upload/w_900,c_limit,q_auto,f_jpg/');
export function bookingConfirmationHtml(request,{now=new Date(),origin='',images={},ar=false,files=[]}={}){
 const tr=text=>bookingText(text,ar),locale=bookingLocale(ar),money=value=>bookingMoney(value,ar);
 const src=url=>images[url]||url;
 const booked=Boolean(request?.journey?.isBooked),title=tr(booked?'Booking confirmation':'Booking request summary');
 const reference=request?.requestNumber||request?.id||'';
 const sections=request?.order?BOOKING_GOALS.map(goal=>({title:ar?goal.ar:goal.title,lines:sectionLines(request.order,goal,ar).lines.filter(line=>!line.empty&&line.key!=='references.photos')})).filter(section=>section.lines.length):[];
 const photos=bookingPhotos(request),prices=Boolean(request?.journey?.showsPrices);
 const kb=bytes=>bytes>=1048576?`${(bytes/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(bytes/1024))} KB`;
 const fileRows=files.map(file=>`<tr><td>${esc(file.name)}</td><td>${esc(file.comment||'')}</td><td class="num">${Number(file.bytes)>0?esc(kb(file.bytes)):''}</td><td>${esc(file.source||'')}</td></tr>`).join('');
 const date=value=>{if(!value)return '';const parsed=new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?`${value}T12:00:00Z`:value);return Number.isFinite(parsed.getTime())?new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'America/Toronto'}).format(parsed):'';};
 const L=(en,arabic)=>ar?arabic:en,order=request?.order||{},event=order.event||request?.event||{};
 const customer=[order.customer?.firstName,order.customer?.lastName].filter(Boolean).join(' ')||request?.customerName||order.customer?.fullName||'';
 const email=order.customer?.email||request?.customerEmail||'';
 const venue=event.venue?.name||event.venueName||request?.event?.venue||'';
 const eventDate=date(event.date||event.eventDate),eventName=event.title||(event.type?bookingFieldValue(order,'event.type',ar,event.type):'');
 const generated=new Intl.DateTimeFormat(locale,{dateStyle:'long',timeStyle:'short',timeZone:'America/Toronto'}).format(now);
 const sectionHead=(number,heading)=>`<div class="section-heading"><span class="section-index">${String(number).padStart(2,'0')}</span><h2>${esc(heading)}</h2></div>`;
 const quoteItems=(request?.items||[]).filter(item=>item.name);
 const itemRows=quoteItems.map(item=>`<tr><td class="item-name">${esc(item.name)}</td><td class="num">${esc(item.quantity??1)}</td><td class="num amount"><bdi dir="ltr">${esc(money(item.unitPrice??0))}</bdi></td><td class="num amount"><bdi dir="ltr">${esc(money(item.lineTotal??((item.quantity??1)*(item.unitPrice??0))))}</bdi></td></tr>`).join('');
 const note=booked?L('Your booking is confirmed. Your date is reserved and the deposit has been recorded.','تم تأكيد حجزك. حُجز موعدك وسُجّل العربون.'):L('This document summarizes your booking request. Your date is reserved only after the quote is accepted and the required deposit is recorded.','يلخص هذا المستند طلب حجزك. لا يُحجز الموعد إلا بعد قبول عرض السعر وتسجيل العربون المطلوب.');
 const detailSections=sections.map((section,index)=>`<section class="document-section"><table class="details"><colgroup><col style="width:34%"><col style="width:66%"></colgroup><thead><tr><th colspan="2">${sectionHead(index+1,section.title)}</th></tr></thead><tbody>${section.lines.map(line=>{const own=(line.items||[]).filter(item=>!item.empty);if(line.items)return `<tr><td class="label" colspan="2"><strong>${esc(line.label)}</strong></td></tr>${own.map(item=>`<tr class="equipment-line"><td class="label">${esc(item.label)}</td><td class="value"><bdi dir="auto">× ${esc(item.value)}</bdi></td></tr>`).join('')}`;if(line.key==='equipment'&&typeof line.value==='string'&&line.value.includes(', '))return `<tr><td class="label">${esc(line.label)}</td><td class="value">${line.value.split(', ').map(part=>`<bdi dir="auto">${esc(part)}</bdi>`).join('<br>')}</td></tr>`;return `<tr><td class="label">${esc(line.label)}</td><td class="value"><bdi dir="auto">${esc(line.value)}</bdi></td></tr>`;}).join('')}</tbody></table></section>`).join('');
 return `<!doctype html><html lang="${ar?'ar':'en'}" dir="${ar?'rtl':'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} - ${esc(reference)}</title><style>
  @font-face{font-family:'IBM Plex Mono';font-weight:400;font-style:normal;src:url('${esc(origin)}/fonts/ibm-plex-mono-latin-400.woff2') format('woff2')}@font-face{font-family:'IBM Plex Mono';font-weight:700;font-style:normal;src:url('${esc(origin)}/fonts/ibm-plex-mono-latin-700.woff2') format('woff2')}
  :root{--ink:#000000;--muted:#1d3a8a;--gold:#1f4fd8;--line:#c7d5f7;--wash:#eef3ff}
  .equipment-line .label{padding-inline-start:18px;font-weight:400}.equipment-line .label::before{content:'– '}
  *{box-sizing:border-box}html{background:#e8eefc}body{font:9pt/1.6 'IBM Plex Mono',ui-monospace,Consolas,monospace;color:var(--ink);margin:28px auto;max-width:816px;padding:42px 46px;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  @page{size:A4;margin:17mm 17mm 19mm;@bottom-left{content:'${esc(ar?'إيكو لتنظيم وترفيه المناسبات':'ECHO EVENT ENTERTAINMENT')}';font:8pt 'IBM Plex Mono',monospace;color:#1d3a8a}@bottom-right{content:'${esc(ar?'صفحة ':'PAGE ')}' counter(page) ' / ' counter(pages);font:8pt 'IBM Plex Mono',monospace;color:#1d3a8a;direction:ltr}}
  h1,h2,p,figure{margin:0}header,section,table,td,th{min-width:0}a{color:inherit;text-decoration:none}h1{font:700 24pt/1.2 'IBM Plex Mono',ui-monospace,Consolas,monospace;letter-spacing:-.035em;max-width:440px;margin-top:14px}
  .masthead{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:18px;border-bottom:1px solid var(--line)}
  .brandline{display:flex;align-items:center;gap:14px}.logo{width:58px;height:58px;object-fit:contain;display:block}.brand{font-size:11pt;font-weight:700;letter-spacing:.02em}.brand-sub{font-size:8pt;color:var(--muted);margin-top:2px}.reference{text-align:end;font-size:8pt;color:var(--muted)}.reference strong{display:block;font:700 9pt/1.7 'IBM Plex Mono',ui-monospace,Consolas,monospace;color:var(--ink);overflow-wrap:anywhere}
  .hero{padding:20px 0 18px;border-bottom:3px solid var(--gold);break-inside:avoid}.eyebrow{color:var(--gold);font-size:8pt;font-weight:700;letter-spacing:.16em;text-transform:uppercase}.hero-top{display:flex;justify-content:space-between;align-items:center;gap:16px}.status{display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border:1px solid #9db6f2;border-radius:4px;font-size:8pt;font-weight:700;color:#12307a;background:#eef3ff}.status::before{content:'';width:5px;height:5px;background:var(--gold);border-radius:50%;flex:none}.hero-sub{margin-top:10px;color:var(--muted);font-size:9pt}
  .overview{display:grid;grid-template-columns:1.1fr 1fr 1.1fr;gap:18px;padding:16px 0 18px;border-bottom:1px solid var(--line);break-inside:avoid}.overview>div+div{border-inline-start:1px solid var(--line);padding-inline-start:18px}.overline{display:block;color:var(--muted);font-size:7.5pt;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px}.overview strong{display:block;font-size:10pt;line-height:1.4;font-weight:600;overflow-wrap:anywhere}.overview small{display:block;margin-top:4px;font-size:8pt;color:var(--muted);overflow-wrap:anywhere}
  .document-section{margin-top:18px}.section-heading{display:flex;align-items:center;gap:10px;padding:0 0 9px;border-bottom:1px solid var(--gold);break-after:avoid}.section-index{font-size:8pt;font-weight:700;letter-spacing:.08em;color:var(--gold)}h2{font-size:11pt;line-height:1.4;letter-spacing:.01em;font-weight:700;color:var(--ink)}
  table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}td,th{text-align:start;vertical-align:top;overflow-wrap:anywhere}th{font-size:8pt;font-weight:600;color:var(--muted)}.details thead th{padding:0;text-transform:none}.details td{padding:5px 10px;border-bottom:1px solid var(--line);font-size:9pt}.details td:first-child{padding-inline-start:0}.details td:last-child{padding-inline-end:0}.details .label{width:34%;color:var(--muted);font-size:8.5pt}.details .value{white-space:pre-wrap;font-weight:500}.details tbody tr:last-child td{border-bottom:0}
  .quote-table thead th{padding:9px 10px;background:var(--wash);border-bottom:1px solid var(--line)}.quote-table td{padding:10px;border-bottom:1px solid var(--line);font-size:9pt}.quote-table th:first-child{width:49%}.quote-table th:nth-child(2){width:9%}.quote-table th:nth-child(3),.quote-table th:nth-child(4){width:21%}.num{text-align:end;font-variant-numeric:tabular-nums}.amount{white-space:nowrap}.item-name{font-weight:600}.quote-table{margin-top:12px}
  .financial-bottom{display:flex;align-items:flex-start;justify-content:space-between;gap:24px;margin-top:16px;break-inside:avoid}.payment-note{flex:1;max-width:46%;font-size:8.5pt;color:var(--muted);white-space:pre-wrap}.payment-note strong{display:block;margin-bottom:6px;font-size:9pt;color:var(--ink)}.totals{width:49%;margin-inline-start:auto;table-layout:auto}.totals td{padding:5px 0;font-size:9pt}.totals td:last-child{padding-inline-start:18px;white-space:nowrap}.totals .total td{padding:10px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--ink);font-size:13pt;font-weight:700}.totals .balance td{color:var(--gold);font-weight:700}.pricing>.section-heading{margin-bottom:0}
  .photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:12px}.photos figure{break-inside:avoid}.photos img{width:100%;height:48mm;object-fit:contain;background:var(--wash);display:block}.photos figcaption{font-size:8pt;color:var(--muted);margin-top:6px;overflow-wrap:anywhere}
  .file-section{break-inside:avoid}.files{margin-top:12px}.files th{padding:8px;background:var(--wash);border-bottom:1px solid var(--line)}.files td{padding:9px 8px;border-bottom:1px solid var(--line);font-size:8pt}.files th:nth-child(1){width:30%}.files th:nth-child(2){width:32%}.files th:nth-child(3){width:12%}.files th:nth-child(4){width:26%}
  .closing{margin-top:16px;padding:12px 0 0;border-top:1px solid var(--gold);break-inside:avoid}.closing strong{display:block;margin-bottom:6px;font-size:9pt}.closing p{font-size:8.5pt;color:var(--muted)}.generated{margin-top:8px!important;font-size:7.5pt!important}.screen-footer{margin-top:22px;color:var(--muted);font-size:7pt;letter-spacing:.1em;text-transform:uppercase}
  html[dir=rtl] h1{letter-spacing:0}html[dir=rtl] .eyebrow,html[dir=rtl] .overline{letter-spacing:0}
  @media print{html,body{background:#fff}body{margin:0;padding:0;max-width:none}.screen-footer{display:none}}
  @media screen and (max-width:600px){body{margin:0;padding:24px}.masthead{align-items:flex-start}.brandline{gap:8px}.brand{font-size:9pt}.logo{width:42px;height:42px}h1{font-size:25pt}.overview{grid-template-columns:1fr;gap:14px}.overview>div+div{border-inline-start:0;padding-inline-start:0}.hero-top{align-items:flex-start;flex-direction:column}}
 </style></head><body>
 <header class="masthead"><div class="brandline"><img class="logo" src="${esc(src(origin+LOGO_PATH))}" alt="Echo Event Entertainment"><div><div class="brand">Echo Event Entertainment</div><div class="brand-sub">${esc(L('DJ Khalil Nahhat','دي جي خليل نحّات'))}</div></div></div><div class="reference">${esc(L('BOOKING REFERENCE','مرجع الحجز'))}<strong>${esc(reference)}</strong>${esc(tr('Requested'))} ${esc(date(request?.createdAt))}</div></header>
 <section class="hero"><div class="hero-top"><span class="eyebrow">${esc(L('Your event, thoughtfully planned','فعاليتك، بتخطيط مدروس'))}</span><span class="status">${esc(bookingStatusLabel(request,ar))}</span></div><h1>${esc(title)}</h1><p class="hero-sub">${esc(eventName||L('Your event details, services and booking information.','تفاصيل فعاليتك وخدماتك ومعلومات حجزك.'))}</p></section>
 <section class="overview"><div><span class="overline">${esc(L('Prepared for','أُعدّ من أجل'))}</span><strong>${esc(customer||L('Client','العميل'))}</strong>${email?`<small>${esc(email)}</small>`:''}</div><div><span class="overline">${esc(L('Event date','تاريخ الفعالية'))}</span><strong>${esc(eventDate||L('To be confirmed','يُحدد لاحقاً'))}</strong>${event.startTime?`<small>${esc(bookingFieldValue(order,'event.startTime',ar,event.startTime))}</small>`:''}</div><div><span class="overline">${esc(L('Venue','المكان'))}</span><strong>${esc(typeof venue==='string'?venue:venue?.name||L('To be confirmed','يُحدد لاحقاً'))}</strong>${event.venue?.city?`<small>${esc(event.venue.city)}</small>`:''}</div></section>
 ${detailSections}
 ${prices?`<section class="document-section pricing">${sectionHead(sections.length+1,L('Quote & payment summary','ملخص عرض السعر والدفع'))}${itemRows?`<table class="quote-table"><thead><tr><th>${esc(L('Service / equipment','الخدمة / المعدات'))}</th><th class="num">${esc(L('Qty','الكمية'))}</th><th class="num">${esc(L('Unit price','سعر الوحدة'))}</th><th class="num">${esc(L('Amount','المبلغ'))}</th></tr></thead><tbody>${itemRows}</tbody></table>`:''}<div class="financial-bottom">${request.paymentInstructions?`<div class="payment-note"><strong>${esc(L('Payment instructions','تعليمات الدفع'))}</strong>${esc(request.paymentInstructions)}</div>`:''}<table class="totals"><tr><td>${esc(tr('Subtotal'))}</td><td class="num">${esc(money(request.subtotal))}</td></tr>${request.discount>0?`<tr><td>${esc(tr('Discount'))}</td><td class="num">-${esc(money(request.discount))}</td></tr>`:''}<tr><td>${esc(tr('Tax'))} (${esc(request.taxPercent??0)}%)</td><td class="num">${esc(money(request.tax))}</td></tr><tr class="total"><td>${esc(tr('Total'))}</td><td class="num">${esc(money(request.total))}</td></tr><tr><td>${esc(tr('Deposit'))}</td><td class="num">${esc(money(request.deposit))}</td></tr><tr class="balance"><td>${esc(tr('Remaining balance'))}</td><td class="num">${esc(money(request.balance??Math.max(0,(request.total||0)-(request.deposit||0))))}</td></tr></table></div></section>`:''}
 ${photos.length?`<section class="document-section">${sectionHead(sections.length+(prices?2:1),tr('Photos'))}<div class="photos">${photos.map(photo=>`<figure><img src="${esc(src(printablePhotoUrl(photo.url)))}" alt="${esc(photo.name)}"><figcaption>${esc(photo.name)}${photo.comment?` - ${esc(photo.comment)}`:''}</figcaption></figure>`).join('')}</div></section>`:''}
 ${fileRows?`<section class="document-section file-section">${sectionHead(sections.length+(prices?2:1)+(photos.length?1:0),L('Documents and shared files','المستندات والملفات المشتركة'))}<table class="files"><thead><tr><th>${esc(L('Name','الاسم'))}</th><th>${esc(L('Comment','ملاحظات'))}</th><th class="num">${esc(L('Size','الحجم'))}</th><th>${esc(L('From','المصدر'))}</th></tr></thead><tbody>${fileRows}</tbody></table></section>`:''}
 <footer class="closing"><strong>${esc(L('Booking information','معلومات الحجز'))}</strong><p>${esc(note)}</p><p class="generated">${esc(tr('Generated'))} ${esc(generated)} (${esc(tr('Toronto time'))}).</p></footer><div class="screen-footer">Echo Event Entertainment - ${esc(reference)}</div>
 </body></html>`;
}
// Fetches an image and returns it as a data: URL, so the PDF carries the picture itself. Null when the browser/host refuses (the plain URL is used then).
async function embed(url){
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  const blob=await (await fetch(url,{signal:controller.signal})).blob();clearTimeout(timer);
  return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>resolve(null);reader.readAsDataURL(blob);});
 }catch{return null;}
}
export function openBookingConfirmation(request,{ar=false,files=[]}={}){ // files: an array, or a promise of one (so the pop-up can open at once, inside the click)
 const tr=text=>bookingText(text,ar);
 const win=window.open('','_blank');
 if(!win)return false; // a blocked pop-up: the button tells the client
 win.document.open();win.document.write(`<!doctype html><html lang="${ar?'ar':'en'}" dir="${ar?'rtl':'ltr'}"><meta charset="utf-8"><title>${esc(tr('Preparing…'))}</title><p style="font:16px Arial;margin:40px">${esc(tr('Preparing your booking information…'))}</p></html>`);win.document.close();
 const origin=window.location.origin,urls=[origin+LOGO_PATH,...bookingPhotos(request).map(photo=>printablePhotoUrl(photo.url))];
 Promise.all([Promise.resolve(files).catch(()=>[]),...urls.map(async url=>[url,await embed(url)])]).then(([fileList,...pairs])=>{
  const images=Object.fromEntries(pairs.filter(([,data])=>data));
  win.document.open();win.document.write(bookingConfirmationHtml(request,{origin,images,ar,files:fileList}));win.document.close();win.focus();
  // Print once, when every picture is in (or after 2.5 s).
  let printed=false;const print=()=>{if(printed)return;printed=true;try{win.print();}catch{/* The client can print from the window. */}};
  // Wait for the document's fonts and embedded images before paginating.
  Promise.all([win.document.fonts?.ready,...Array.from(win.document.images,image=>image.decode?.().catch(()=>{}))]).then(print);
  setTimeout(print,4000);
 });
 return true;
}
