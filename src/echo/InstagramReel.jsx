import './instagramReel.css';
import {useEffect,useRef,useState} from 'react';
import {instagramReelUrl} from '../lib/instagramReel';
let embedScript;
function loadInstagram(){
 if(window.instgrm?.Embeds)return Promise.resolve();
 if(!embedScript)embedScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://www.instagram.com/embed.js';script.async=true;
  script.onload=resolve;script.onerror=()=>{embedScript=null;script.remove();reject(Error('Instagram could not load'));};document.head.appendChild(script);
 });
 return embedScript;
}
export default function InstagramReel({url,title='Instagram Reel',ar=false}){
 const host=useRef(null),[failed,setFailed]=useState(false),permalink=instagramReelUrl(url);
 useEffect(()=>{if(!permalink)return;let active=true;setFailed(false);
  // Instagram owns its iframe DOM. Give each Reel a fresh placeholder on navigation.
  const quote=document.createElement('blockquote');quote.className='instagram-media';quote.dataset.instgrmPermalink=permalink;quote.dataset.instgrmVersion='14';
  const link=document.createElement('a');link.href=permalink;link.textContent=title;quote.appendChild(link);host.current.replaceChildren(quote);
  loadInstagram().then(()=>{if(active)window.instgrm?.Embeds.process();}).catch(()=>{if(active)setFailed(true);});
  return()=>{active=false;};
 },[permalink,title]);
 return <div className="instagram-reel"><div className="instagram-reel-content" ref={host}/>{failed&&<p role="status">{ar?'تعذر تحميل إنستغرام هنا. افتح الفيديو أدناه.':'Instagram could not load here. Open the Reel below.'}</p>}<a className="instagram-reel-link" href={permalink||'https://www.instagram.com/'} target="_blank" rel="noopener noreferrer">{ar?'فتح على إنستغرام':'Open on Instagram'}</a></div>;
}
