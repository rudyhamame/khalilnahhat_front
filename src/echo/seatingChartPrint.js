// Isolate printing from the fullscreen modal, workspace zoom and app print rules.
export async function printSeatingCard(card,title,ar=false){
 const frame=document.createElement('iframe');frame.title=title;
 Object.assign(frame.style,{position:'fixed',width:'1px',height:'1px',left:'-10000px',top:'0',border:'0'});
 (card.closest('dialog')||document.body).append(frame);
 const doc=frame.contentDocument;
 doc.open();doc.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');doc.close();
 doc.title=title;doc.documentElement.lang=ar?'ar':'en';doc.documentElement.dir=ar?'rtl':'ltr';
 const style=doc.createElement('style');style.textContent=`
 @page{size:letter;margin:12mm}*{box-sizing:border-box}body{margin:0;color:#17262c;background:#fff;font:12px/1.45 Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 h2{font-size:22px;margin:0 0 4px}h3{font-size:13px;margin:0 0 6px}p{margin:0 0 12px}svg{max-width:100%;max-height:205mm;break-inside:avoid} .sc-no-print{display:none!important}
 .sc-card-tables{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.sc-card-tables section{break-inside:avoid;border:1px solid #c5ccce;border-radius:6px;padding:10px}.sc-card-tables ul{list-style:none;padding:0;margin:0}.sc-card-tables li{overflow-wrap:anywhere}
 .sc-blueprint-inventory{columns:2;column-gap:24px;padding-inline-start:18px}.sc-blueprint-inventory li{break-inside:avoid}
 `;doc.head.append(style);
 const content=card.cloneNode(true);content.querySelectorAll('.sc-no-print').forEach(e=>e.remove());doc.body.append(...content.childNodes);
 await doc.fonts.ready;
 const cleanup=()=>frame.remove();frame.contentWindow.addEventListener('afterprint',cleanup,{once:true});
 try{frame.contentWindow.focus();frame.contentWindow.print();}catch(error){cleanup();throw error;}
 // Browsers without afterprint can still finish printing before this cleanup.
 setTimeout(cleanup,300000);
}
