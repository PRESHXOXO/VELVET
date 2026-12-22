import {state,syncLibrary,refreshLibraryState} from '../core/state.js';
import {playFromQueue} from '../core/player.js';
import {escapeHtml as esc,getTrackArtwork} from '../ui/templates.js';
import {menu} from '../lounge.js';

export function mountLibraryPage(root){
 refreshLibraryState();
 function render(){
 const groups=[...state.playlists,{name:'Liked songs',songs:state.liked},{name:'Recently played',songs:state.recent}];
 root.innerHTML='<div class="collection"><h1>Your library</h1><p>Your music, saved on this device.</p><div class="choices"><button id="newList">+ Create playlist</button><a href="search.html">Find music</a><button id="localAudio">My audio</button></div></div>';
 const box=root.firstChild;
 box.querySelector('#newList').onclick=()=>document.querySelector('[data-open-create-playlist]').click();
 box.querySelector('#localAudio').onclick=()=>document.getElementById('audioOpen').click();
 groups.forEach(g=>{
 const group=document.createElement('section');box.append(group);
 group.innerHTML='<h2>'+esc(g.name)+'</h2>';
 if(g.id){
 const key='velvet-cover-'+g.id;
 const src=localStorage.getItem(key);
 if(src?.startsWith('data:image/jpeg;base64,')){const img=new Image();img.src=src;img.alt='';group.prepend(img)}
 const label=document.createElement('label');label.innerHTML='Change cover <input type="file" accept="image/*">';group.append(label);
 label.lastChild.onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{const img=await createImageBitmap(file);const canvas=document.createElement('canvas');canvas.width=canvas.height=320;const s=Math.min(img.width,img.height);
 canvas.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320);
 localStorage.setItem(key,canvas.toDataURL('image/jpeg',.8));render()}catch{alert('Unable to save cover. Try a smaller image or free up space.')}
 };
 }
 if(!g.songs.length)group.insertAdjacentHTML('beforeend','<p>'+(g.id?'Use + on a song to add it here.':g.name==='Liked songs'?'Tap the heart on a song to save it.':'Play a mix to start your history.')+'</p>');
 let from;
 function move(i,j){if(!g.id||i==null||j<0||j>=g.songs.length)return;g.songs.splice(j,0,g.songs.splice(i,1)[0]);syncLibrary();render()}
 g.songs.forEach((t,i)=>{
 const row=document.createElement('div');row.className='songline';group.append(row);
 row.innerHTML='<button><img alt="" src="'+esc(getTrackArtwork(t))+'"><span>'+esc(t.title)+'<small>'+esc(t.artist)+'</small></span></button><button aria-label="Song options">•••</button>';
 row.firstChild.onclick=()=>playFromQueue([...g.songs],i);row.lastChild.onclick=()=>menu(t);
 if(g.id){
 row.draggable=true;row.ondragstart=()=>from=i;row.ondragend=()=>from=null;row.ondragover=e=>e.preventDefault();row.ondrop=e=>{e.preventDefault();move(from,i)};
 for(const d of [-1,1]){const b=document.createElement('button');b.textContent=d<0?'↑':'↓';b.setAttribute('aria-label',d<0?'Move up':'Move down');b.onclick=()=>move(i,i+d);row.append(b)}
 }
 });
 });
 }
 if(!root.boundLibrary){root.boundLibrary=true;window.addEventListener('velvet:library-changed',()=>{if(root.isConnected)render()})}
 render();
}
