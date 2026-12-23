import {stations} from './broadcasts.js';
import {pauseDiscovery} from './core/player.js';

const audio=new Audio();
const dock=document.createElement('aside');
dock.id='radioDock';
dock.hidden=true;
dock.setAttribute('aria-label','Background radio');
dock.innerHTML=`<button class="tuner" aria-label="Choose radio station"><strong></strong><small role="status"></small></button>
<input aria-label="Radio volume" type="range" min="0" max="100" value="70">
<button class="toggle">Pause</button><button aria-label="Next station">›</button><button aria-label="Stop radio">×</button>`;
const picker=document.createElement('dialog');
picker.id='radioPicker';
picker.innerHTML='<button class="closeRadio">Close ×</button><h2>Live radio</h2><p>18 stations from 181.FM · Plays across tabs</p>';
const toggle=dock.querySelector('.toggle');
const volume=dock.querySelector('input');
const session=navigator.mediaSession;
let current,attempt=0,phase='';
function paint(){
 const active=current && !audio.paused && phase!=='Unavailable';
 dock.hidden=!current;
 document.documentElement.classList.toggle('radioActive',!!current);
 dock.querySelector('strong').textContent=current?.name||'';
 dock.querySelector('small').textContent=phase+' · 181.FM';
 toggle.textContent=active?'Pause':phase==='Unavailable'?'Retry':'Play';
 if(current && session)session.playbackState=active?'playing':'paused';
 const hero=document.querySelector('[data-broadcast]');
 if(hero)hero.textContent=active?'Ⅱ　Pause radio':current?'▶　Resume radio':'▶　Play radio';
}
function controls(enabled){
 if(!session)return;
 for(const [name,fn] of Object.entries({play:()=>tune(current),pause,stop,nexttrack:()=>step(1),previoustrack:()=>step(-1)})){
  try{session.setActionHandler(name,enabled?fn:null)}catch{}
 }
 if(window.MediaMetadata)session.metadata=enabled?new MediaMetadata({title:current.name,artist:'181.FM',album:'Velvet Radio',artwork:[{src:'/assets/velvet-512.png',sizes:'512x512',type:'image/png'}]}):null;
}
function pause(){
 if(!current)return;
 attempt++;audio.pause();phase='Paused';paint();
}
function stop(){
 if(!current)return;
 pause();controls(false);current=null;audio.removeAttribute('src');audio.load();paint();
}
function step(n){if(current)tune(stations[(current.i+n+stations.length)%stations.length])}
function tune(station){
 if(!station)return;
 pauseDiscovery();
 window.dispatchEvent(new Event('velvet:radio'));
 const token=++attempt;
 current=station;phase='Connecting';
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 controls(true);
 audio.src='https://listen.181fm.com/181-'+station.id+'_128k.mp3';
 audio.volume=Number(volume.value)/100;
 audio.play().catch(()=>{if(token===attempt){phase='Unavailable';paint()}});
 paint();
}
function switchRadio(){
 if(current&&!audio.paused&&phase!=='Unavailable')pause();
 else tune(current||stations[0]);
}
export function bindRadio(hero){
 hero.onclick=switchRadio;paint();
}
export function installRadio(){
 document.body.append(dock,picker);
 for(const station of stations){
  const b=document.createElement('button');
  b.textContent=station.name+' · '+station.genre;
  b.onclick=()=>{picker.close();tune(station)};
  picker.append(b);
 }
 picker.querySelector('button').onclick=()=>picker.close();
 dock.firstElementChild.onclick=()=>picker.showModal();
 toggle.onclick=switchRadio;
 toggle.nextElementSibling.onclick=()=>step(1);
 dock.lastElementChild.onclick=stop;
 volume.oninput=()=>audio.volume=Number(volume.value)/100;
 audio.onplaying=()=>{if(current&&!audio.paused){phase='Live';paint()}};
 audio.onwaiting=()=>{if(current&&!audio.paused){phase='Buffering';paint()}};
 audio.onpause=()=>{if(current&&audio.paused&&phase!=='Unavailable'){phase='Paused';paint()}};
 audio.onerror=()=>{if(current&&audio.error){phase='Unavailable';paint()}};
 audio.onended=()=>{if(current){phase='Unavailable';paint()}};
 document.addEventListener('click',e=>{
  const link=e.target.closest('a[href]');
  if(e.target.closest('[data-tuner]')||(current&&link?.getAttribute('href')==='live.html')){
   e.preventDefault();picker.showModal();
  }
 },true);
 window.addEventListener('velvet:discovery',stop);
 window.addEventListener('velvet:local-play',stop);
 window.addEventListener('pagehide',stop);
}
