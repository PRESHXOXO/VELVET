
import { pauseDiscovery } from '../core/player.js';

function openFiles(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('velvet-audio',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id',autoIncrement:true});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
function files(db,action){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readwrite');
    const store=tx.objectStore('files');
    action?.(store);
    const all=store.getAll();
    tx.oncomplete=()=>resolve(all.result);
    tx.onabort=()=>reject(tx.error);
  });
}
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const title=file=>file.name.replace(/\.[^.]+$/,'');
export function installAudio(){
  const header=document.querySelector('.midnav');
  const nav=header.querySelector('nav');
  const holder=document.createElement('div');
  holder.className='midnav mobileHolder';
  document.body.append(holder);
  const mobile=matchMedia('(max-width:850px)');
  function placeNav(){
    if(mobile.matches)holder.append(nav);
    else header.insertBefore(nav,document.getElementById('audioOpen'));
  }
  placeNav();
  mobile.addEventListener('change',placeNav);
  const html=document.createElement('div');
  html.innerHTML=`
    <audio id="localMusic" playsinline preload="metadata"></audio>
    <aside id="localBar" hidden>
      <button id="expandAudio"></button><button id="localToggle" aria-label="Play or pause">▶</button>
      <button id="localNext" aria-label="Next track">▶|</button>
    </aside>
    <dialog id="listening" aria-label="My Audio">
      <div class="listenHead"><h1>My Audio</h1><button id="minimize">Done</button></div>
      <section id="localStage" hidden>
        <div id="disc"><img alt="" src="/assets/velvet-512.png"></div>
        <h2 id="localTitle"></h2><label class="artChoice">Choose cover<input id="coverPicker" type="file" accept="image/jpeg,image/png,image/webp"></label>
        <input id="seekLocal" type="range" aria-label="Playback position" min="0" step="0.1" value="0">
        <div class="times"><span id="elapsed"></span><span id="lengthLocal"></span></div>
        <div class="transport"><button id="previousLocal" aria-label="Previous track">|◀</button>
        <button id="playLocal">Play</button><button id="nextLocal" aria-label="Next track">▶|</button></div>
      </section>
      <p id="audioNote" role="status"></p>
      <label class="addMusic">＋ Add audio files<input id="chooseMusic" type="file" accept="audio/*,.m4a,.mp3,.wav,.aac" multiple></label>
      <p>Choose music you own or have permission to play. Files stay on this device. Clearing site data removes these copies.</p>
      <div id="audioList"></div>
    </dialog>`;
  document.body.append(html);
  const el=id=>document.getElementById(id);
  const audio=el('localMusic'),panel=el('listening'),bar=el('localBar'),note=el('audioNote');
  const session=navigator.mediaSession;
  const savedKey='velvet-local-position';
  let db,queue=[],index=-1,url='',lastSave=0;
  const current=()=>queue[index];
  function save(){
    if(!current())return;
    try{localStorage.setItem(savedKey,JSON.stringify({id:current().id,time:audio.currentTime,active:!bar.hidden}))}catch{}
  }
  function display(){
    const name=current()?title(current().file):'';
    el('localStage').hidden=!current();
    el('localTitle').textContent=name;
    el('expandAudio').textContent=name;
    el('localToggle').textContent=audio.paused?'▶':'Ⅱ';
    el('playLocal').textContent=audio.paused?'Play':'Pause';
    document.documentElement.classList.toggle('localActive',!bar.hidden);
    if(!bar.hidden && session)session.playbackState=audio.paused?'paused':'playing';
    el('audioList').replaceChildren();
    queue.forEach((item,i)=>{
      const row=document.createElement('div'),song=document.createElement('button'),remove=document.createElement('button');
      song.textContent=title(item.file);
      song.setAttribute('aria-current',String(i===index));
      song.onclick=()=>select(i,true);
      remove.textContent='×';
      remove.setAttribute('aria-label','Remove '+song.textContent);
      remove.onclick=async()=>{
        if(!confirm('Remove '+song.textContent+' from Velvet on this device?'))return;
        const id=current()?.id;
        try{queue=await files(db,store=>store.delete(item.id))}catch{note.textContent='Could not remove this file.';return}
        if(id!==item.id){index=queue.findIndex(t=>t.id===id);display();save();return}
        audio.pause();
        if(queue.length) select(Math.min(i,queue.length-1),false);
        else{
          index=-1;release();audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);
          localStorage.removeItem(savedKey);display();
        }
      };
      row.append(song,remove);el('audioList').append(row);
    });
  }
  const actions={
    play:()=>play(),pause:()=>audio.pause(),nexttrack:()=>step(1),previoustrack:()=>step(-1),
    seekto:e=>{if(Number.isFinite(e.seekTime))audio.currentTime=e.seekTime}
  };
  function controls(active){
    if(!session)return;
    for(const [action,fn] of Object.entries(actions)){
      try{session.setActionHandler(action,active?fn:null)}catch{}
    }
    if(window.MediaMetadata)session.metadata=active?new MediaMetadata({
      title:title(current().file),artist:'Velvet • My Audio',
      artwork:coverUrl?[{src:coverUrl,type:current().art.type}]:[{src:'/assets/velvet-512.png',sizes:'512x512',type:'image/png'}]
    }):null;
  }
  function release(){
    if(bar.hidden)return;
    audio.pause();bar.hidden=true;controls(false);display();save();
  }
  window.addEventListener('velvet:discovery',release);
  window.addEventListener('velvet:radio',release);
  function play(){
    if(!current())return;
    window.dispatchEvent(new Event("velvet:local-play"));
    pauseDiscovery(); try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch{}
    bar.hidden=false;controls(true);
    note.textContent='';
    audio.play().catch(err=>{
      if(err.name!=='AbortError')note.textContent='Could not start this file. Tap Play or try an MP3 or M4A.';
    });
    display();save();
  }
  let coverUrl='';
  function cover(){
    if(coverUrl)URL.revokeObjectURL(coverUrl);
    coverUrl=current()?.art?URL.createObjectURL(current().art):'';
    el('disc').querySelector('img').src=coverUrl||'/assets/velvet-512.png';
  }
  el('coverPicker').onchange=async e=>{
    const art=e.target.files[0],track=current();
    e.target.value='';
    if(!art||!track)return;
    try{
      await files(db,store=>store.put({...track,art}));
      track.art=art;
      if(current()===track){cover();if(!bar.hidden)controls(true)}
    }catch{note.textContent='Could not save the cover.'}
  };
  function select(i,start,position=0){
    if(!queue[i])return;
    audio.pause();
    index=i;cover();
    if(url)URL.revokeObjectURL(url);
    url=URL.createObjectURL(current().file);
    audio.src=url;
    audio.onloadedmetadata=()=>{
      if(position>0 && position<audio.duration) audio.currentTime=position;
      progress();
    };
    if(start)play();
    else{if(!bar.hidden)controls(true);display()}
  }
  function step(n){if(queue.length)select((index+n+queue.length)%queue.length,true)}
  function progress(){
    const duration=Number.isFinite(audio.duration)?audio.duration:0;
    el('seekLocal').max=duration;
    el('seekLocal').value=audio.currentTime;
    el('elapsed').textContent=time(audio.currentTime);
    el('lengthLocal').textContent=time(duration);
    if(!bar.hidden && duration && session?.setPositionState){
      try{session.setPositionState({duration,position:Math.min(duration,audio.currentTime),playbackRate:1})}catch{}
    }
    if(Date.now()-lastSave>4000 && !audio.paused){save();lastSave=Date.now()}
  }
  audio.ontimeupdate=progress;
  audio.onplay=display;
  audio.onpause=()=>{display();save()};
  audio.onended=()=>{if(index+1<queue.length)step(1);else{audio.currentTime=0;save()}};
  audio.onerror=()=>{if(current())note.textContent='Unable to read this track. Try an MP3 or M4A.'};
  window.addEventListener('pagehide',save);
  el('seekLocal').oninput=e=>{if(audio.duration)audio.currentTime=Number(e.target.value)};
  el('playLocal').onclick=el('localToggle').onclick=()=>audio.paused?play():audio.pause();
  el('nextLocal').onclick=el('localNext').onclick=()=>step(1);
  el('previousLocal').onclick=()=>step(-1);
  let x,y;
  el('disc').ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};
  el('disc').ontouchend=e=>{
    const dx=e.changedTouches[0].clientX-x;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-y))step(dx<0?1:-1);
  };
  el('audioOpen').onclick=el('expandAudio').onclick=()=>{pauseDiscovery();panel.showModal()};
  el('minimize').onclick=()=>panel.close();
  const picker=el('chooseMusic');
  picker.disabled=true;
  picker.onchange=async()=>{
    const chosen=Array.from(picker.files);
    picker.value='';
    if(!chosen.length)return;
    picker.disabled=true;
    note.textContent='Saving on this device…';
    try{
      const first=queue.length;
      queue=await files(db,store=>chosen.forEach(file=>store.add({file})));
      if(index<0)select(first,false);
      display();note.textContent='Added '+chosen.length+'. Tap a track to play.';
    }catch{note.textContent='Unable to save files. Check device storage and try again.'}
    finally{picker.disabled=false}
  };
  openFiles().then(async database=>{
    db=database;queue=await files(db);
    let saved;
    try{saved=JSON.parse(localStorage.getItem(savedKey))}catch{}
    if(queue.length){
      bar.hidden=!saved?.active;
      select(Math.max(0,queue.findIndex(t=>t.id===saved?.id)),false,saved?.time);
    }
    picker.disabled=false;
  }).catch(()=>note.textContent='Local storage is unavailable. Open Velvet outside private browsing.');
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/velvet-worker.js').catch(()=>{});
}


