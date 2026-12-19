import {state,registerTrackPlayback} from './state.js';
import {safeVideoId} from './sanitize.js';

let selected=null;
export function initPlayer(){
  document.getElementById('dismissTrack').onclick=()=>{
    selected=null;
    refreshPlayer();
  };
  document.getElementById('externalTrack').onclick=()=>{
    if(selected)registerTrackPlayback(selected);
  };
}
export function refreshPlayer(){
  const bar=document.getElementById('playerBar');
  bar.classList.toggle('visible',Boolean(selected));
  if(!selected)return;
  document.getElementById('playerArt').src=selected.thumb||'';
  document.getElementById('playerTitle').textContent=selected.title;
  document.getElementById('playerArtist').textContent=selected.artist;
  document.getElementById('externalTrack').href='https://www.youtube.com/watch?v='+safeVideoId(selected.videoId);
}
export function playFromQueue(queue,index=0){
  if(!safeVideoId(queue?.[index]?.videoId))return;
  window.dispatchEvent(new Event('velvet:discovery'));
  state.queue=[...queue];
  state.queueIndex=index;
  selected=queue[index];
  refreshPlayer();
}
export function togglePlay(){playFromQueue(state.queue,state.queueIndex)}
export function pauseDiscovery(){selected=null;refreshPlayer()}
