import {state,isLiked,toggleLike,addTrackToPlaylist,createPlaylistFromTracks,toggleShufflePlayback,cycleRepeatMode} from './core/state.js';
import {playFromQueue,togglePlay,nextTrack,prevTrack} from './core/player.js';
import {getDuration,getCurrentTime,ensurePlayer} from './core/youtube.js';
import {catalogTracks as songs,getStationTracks} from './core/catalog.js';
import {escapeHtml as esc,getTrackArtwork} from './ui/templates.js';
import {toast} from './core/ui.js';
export const mixes=['After Hours','Silk Sheets','The Soft Life','Sunday Reset','Passenger Princess','Heartbreak Hotel','The Function','Brown Sugar','2000s Fine','Main Character Energy'];
export const tracks=i=>[...new Map([...[6,6,10,11,2,6,4,1,2,7].map(getStationTracks)[i],...getStationTracks([1,10,1,10,7,0,9,11,0,9][i])].map(t=>[t.videoId,t])).values()];
export const search=q=>'search.html?q='+encodeURIComponent(q);
export function choices(){
 return '<div class="choices">'+['Aaliyah','Brandy','Usher','90s R&B','Neo Soul','2000s R&B','Slow Jams','Hip Hop'].map(q=>'<a href="'+search(q)+'">'+esc(q)+'</a>').join('')+'</div>';
}
const sheet=document.createElement('dialog');
sheet.id='lounge';
document.body.append(sheet);
function show(title,content){
 sheet.innerHTML='<button class="done">Close ×</button><h2>'+esc(title)+'</h2>'+content;
 sheet.querySelector('.done').onclick=()=>sheet.close();
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
function action(name,run){
 const b=document.createElement('button'); b.textContent=name;b.onclick=run;sheet.append(b);return b;
}
export function menu(t){
 show(t.title,'<p>'+esc(t.artist)+'</p>');
 action(isLiked(t.videoId)?'♥ Remove from favorites':'♡ Like song',()=>{toggleLike(t);window.dispatchEvent(new Event("velvet:library-changed"));sheet.close()});
 action('Add to playlist',()=>{
 show('Add to playlist','');
 for(const p of state.playlists)action(p.name,()=>{sheet.close();const ok=addTrackToPlaylist(t,p.id);window.dispatchEvent(new Event("velvet:library-changed"));toast(ok?'Added to playlist':'Already saved or unavailable')});
 action('+ New playlist',()=>{const name=prompt('Playlist name');if(name?.trim()){createPlaylistFromTracks(name,[t]);window.dispatchEvent(new Event("velvet:library-changed"));sheet.close()}});
 });
 const link=document.createElement('a');link.textContent='Open on YouTube ↗';link.href='https://www.youtube.com/watch?v='+encodeURIComponent(t.videoId);link.target='_blank';link.rel='noopener';sheet.append(link);
 action('Start song radio',()=>{sheet.close();playFromQueue([t,...songs.filter(s=>s.videoId!==t.videoId&&(s.artist===t.artist||s.moods?.some(m=>t.moods?.includes(m)))).slice(0,20)],0)});
 action('Share song',async()=>{const url='https://www.youtube.com/watch?v='+encodeURIComponent(t.videoId);try{if(navigator.share)await navigator.share({title:t.title,url});else{await navigator.clipboard.writeText(url);sheet.close();toast('Link copied')}}catch(e){if(e.name!=='AbortError')prompt('Copy link',url)}});
}
export function preferences(refresh){
 const selected=new Set(profile());
 show('Make it yours','<p>Pick genres, artists and moods. Saved on this device.</p>');
 for(const group of [['90s R&B','2000s R&B','Neo Soul','Hip Hop Classics'],[...new Set(songs.map(t=>t.artist))].slice(0,12),['Slow Jams','Chill Vibes','Workout Hype','Sunday Morning']]){
 const row=document.createElement('div');row.className='choices';sheet.append(row);
 for(const label of group){
 const b=action(label,()=>{selected.has(label)?selected.delete(label):selected.add(label);b.setAttribute('aria-pressed',selected.has(label))});
 b.setAttribute('aria-pressed',selected.has(label));row.append(b);
 }}
 action('Save my picks',()=>{localStorage.setItem('velvet-picks',JSON.stringify([...selected]));sheet.close();refresh()});
}
export function profile(){try{return JSON.parse(localStorage.getItem('velvet-picks'))||[]}catch{return []}}
let timer,until=0;
const lyrics=new Map();
function loadLyrics(){
 const track=state.currentTrack.videoId;
 const picker=document.createElement('input');
 picker.type='file';picker.accept='.lrc';
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  if(file.size>500000)return alert('Choose a smaller LRC file.');
  const lines=(await file.text()).split(/\r?\n/).flatMap(line=>Array.from(line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g),m=>({time:60*Number(m[1])+Number(m[2]),text:line.slice(line.lastIndexOf(']')+1)}))).sort((a,b)=>a.time-b.time);
  if(lines.length)lyrics.set(track,lines);else alert('Choose a timed .lrc lyrics file.');
 };
 picker.click();
}
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
function expand(){
 const t=state.currentTrack;if(!t)return;
 show('Now playing','<img class="jacket" alt=""><h3></h3><p></p><input type="range" aria-label="Seek" min="0" max="1000"><small></small><div class="transport"></div>');
 const lyric=document.createElement('div');lyric.className='lyric';sheet.querySelector('input').before(lyric);
 const input=sheet.querySelector('input'),row=sheet.querySelector('.transport');
 const btn=(n,f)=>{const b=action(n,f);row.append(b);return b};
 btn('Previous',prevTrack);const play=btn('Play',togglePlay);btn('Next',nextTrack);
 const shuffle=action('Shuffle',()=>{toggleShufflePlayback();update()});
 const repeat=action('Repeat',()=>{cycleRepeatMode();update()});
 action('Like, add or share …',()=>menu(state.currentTrack));
 action('Load synced lyrics (.lrc)',loadLyrics);
 action('Up next',()=>{sheet.close();document.getElementById('queueToggle').click()});
 const sleep=action('Sleep timer',()=>{const n=prompt('Minutes until pause (0 to cancel)','30');if(n===null||!Number.isFinite(+n)||+n<0||+n>1440)return;clearTimeout(timer);until=+n?Date.now()+n*60000:0;if(until)timer=setTimeout(()=>{until=0;if(state.isPlaying)togglePlay()},n*60000);update()});
 input.onchange=async()=>{const p=await ensurePlayer();p.seekTo(input.value/1000*await getDuration(),true)};
 let start;
 sheet.ontouchstart=e=>start=e.touches[0].clientX;
 sheet.ontouchend=e=>{if(e.target.matches('.jacket')){const d=e.changedTouches[0].clientX-start;if(Math.abs(d)>70)(d<0?nextTrack:prevTrack)()}};
 async function update(){
 if(!sheet.open||!input.isConnected){clearInterval(id);return}
 const s=state.currentTrack;
 const img=sheet.querySelector('img');
 if(img.dataset.id!==s.videoId){img.src=getTrackArtwork(s);img.dataset.id=s.videoId;sheet.querySelector('h3').textContent=s.title;sheet.querySelector('p').textContent=s.artist}
 play.textContent=state.isPlaying?'Pause':'Play';shuffle.textContent='Shuffle · '+(state.shuffle?'On':'Off');repeat.textContent='Repeat · '+state.repeatMode;
 sleep.textContent=until?'Sleep in '+Math.ceil((until-Date.now())/60000)+' min':'Sleep timer';
 try{const [pos,len]=await Promise.all([getCurrentTime(),getDuration()]);if(!input.isConnected)return;
 if(document.activeElement!==input&&len)input.value=1000*pos/len;
 lyric.textContent=lyrics.get(s.videoId)?.findLast(l=>l.time<=pos)?.text||'';
 sheet.querySelector('small').textContent=problem|| (len?time(pos)+' / '+time(len):'Waiting for audio…')}catch{}
 }
 const id=setInterval(update,750);update();
}
let problem='';
export function install(){
 const status=document.createElement('div');status.id='musicStatus';status.role='status';document.body.append(status);
 let dismiss;
 function notice(msg){clearTimeout(dismiss);problem=msg;status.textContent=msg;if(msg) dismiss=setTimeout(()=>status.textContent='',5500)}
 window.addEventListener('velvet:media-state',e=>{
  if(e.detail.id!==state.currentTrack?.videoId)return;
  if(e.detail.code===3)notice('Buffering…');else if(e.detail.code===1)notice('');
  meta.classList.toggle('sounding',e.detail.code===1);
 });
 window.addEventListener('velvet:discovery',()=>notice(''));
 window.addEventListener('velvet:unavailable',()=>{notice('Unavailable · Try Next or ');const link=document.createElement('a');link.href='https://www.youtube.com/watch?v='+encodeURIComponent(state.currentTrack?.videoId||'');link.textContent='open YouTube ↗';link.target='_blank';link.rel='noopener';status.append(link)});
 window.addEventListener('velvet:play-blocked',()=>notice('Tap Play to resume'));
 status.onclick=()=>notice('');
 document.addEventListener('load',e=>{
  const image=e.target;
  if(image.matches?.('.tile img,.songline img,.jacket,#playerArt')&&image.naturalWidth<=120&&image.src.includes('ytimg.com'))image.src='/assets/velvet-512.png';
 },true);
 document.addEventListener('error',e=>{
  if(e.target.matches?.('.tile img,.songline img,.jacket,#playerArt')&&e.target.src.includes('ytimg.com'))e.target.src='/assets/velvet-512.png';
 },true);
 const meta=document.querySelector('#playerBar .player-meta');
 meta.tabIndex=0;meta.role='button';meta.setAttribute('aria-label','Expand now playing');meta.onclick=expand;
 meta.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();expand()}};
 const like=document.createElement('button');like.id='quickLike';like.setAttribute('aria-label','Favorite current song');
 like.onclick=()=>{if(state.currentTrack)toggleLike(state.currentTrack);window.dispatchEvent(new Event("velvet:library-changed"))};
 document.querySelector('#queueToggle').before(like);
 const line=document.createElement('div');line.dataset.playerProgressFill='';line.id='silkProgress';meta.parentElement.append(line);
 function syncControls(){
 const t=state.currentTrack;like.textContent=t&&isLiked(t.videoId)?'♥':'♡';
 const hero=document.querySelector('.feature button');
 if(hero)hero.textContent=state.isPlaying&&t?'Ⅱ　Pause':'▶　Play mix';
 }
 window.addEventListener('velvet:playback-changed',syncControls);
 window.addEventListener('velvet:library-changed',syncControls);
 syncControls();
}
