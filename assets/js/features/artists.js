import {getArtistSlugs,getArtistProfile,getArtistTracks,normalizeSearch} from '../core/catalog.js';
import {fetchLiveTracks,dedupeTracks} from '../core/search.js';
import {playFromQueue} from '../core/player.js';
import {createPlaylistFromTracks,isFavoriteArtist,pushRecentArtist,toggleFavoriteArtist} from '../core/state.js';
import {escapeHtml as esc,getTrackArtwork,songRow} from '../ui/templates.js';
import {bindSongRowActions,toast} from '../core/ui.js';

function portrait(profile){
  const initials = profile.name.split(' ').slice(0,2).map(word=>word[0]).join('');
  return `<span class="portrait"><i>${esc(initials)}</i>${profile.image?`<img src="${esc(profile.image)}" alt="">`:''}</span>`;
}

export function renderArtistsPage(root){
  const profiles=getArtistSlugs().map(getArtistProfile);
  const slug=location.hash.slice(8).replace(/^beyonc$/,'beyonce');
  const active=profiles.find(p=>p.slug===slug);
  const version=root.artistVersion=(root.artistVersion||0)+1;
  if(!active){
    root.innerHTML=`<section class="voices">
      <div class="voiceHead"><h1>Artists</h1>
      <input type="search" placeholder="Find an artist" aria-label="Find an artist">
      <button aria-pressed="false">♥ Favorites</button></div>
      <div class="voiceGrid"></div><p role="status"></p></section>`;
    const input=root.querySelector('input'), favorites=root.querySelector('button');
    function filter(){
      const query=normalizeSearch(input.value);
      const saved=favorites.getAttribute('aria-pressed')==='true';
      const shown=profiles.filter(p=>(!saved||isFavoriteArtist(p.slug)) && normalizeSearch(p.name).includes(query));
      root.querySelector('.voiceGrid').innerHTML=shown.map(p=>
        `<a href="artists.html#artist-${esc(p.slug)}">${portrait(p)}<strong>${isFavoriteArtist(p.slug)?'♥ ':''}${esc(p.name)}</strong></a>`).join('');
      root.querySelector('[role=status]').innerHTML=shown.length?'':query?
        `<a href="search.html?q=${encodeURIComponent(query)}">Search YouTube for ${esc(input.value)} →</a>`:'Save artists to see them here.';
      root.querySelectorAll('img').forEach(img=>img.onerror=()=>img.remove());
    }
    input.oninput=filter;
    favorites.onclick=()=>{favorites.setAttribute('aria-pressed',String(favorites.getAttribute('aria-pressed')!=='true'));filter()};
    filter();
    return;
  }
  pushRecentArtist(slug);
  const name=esc(active.name);
  let tracks=getArtistTracks(slug);
  root.innerHTML=`<section class="voices">
    <a href="artists.html">← All artists</a>
    <div class="voiceBio">${portrait(active)}<div><h1>${name}</h1>
      <div class="voiceButtons">
        <button id="playArtistTracks">View tracks</button><button id="shuffleArtistTracks">Shuffle</button>
        <button id="toggleArtistPin"></button><button id="buildArtistStack">+ Playlist</button>
      </div></div></div>
    <h2>Tracks</h2><p role="status">Finding more music…</p><div class="song-list"></div>
    <a href="search.html?q=${encodeURIComponent(active.name)}">More from ${name} →</a></section>`;
  const pin=root.querySelector('#toggleArtistPin');
  function updatePin(){
    const saved=isFavoriteArtist(slug);
    pin.textContent=saved?'♥ Saved':'♡ Save';
    pin.setAttribute('aria-pressed',String(saved));
  }
  updatePin();
  pin.onclick=()=>{toggleFavoriteArtist(slug);updatePin()};
  root.querySelector('#playArtistTracks').onclick=()=>{playFromQueue(tracks,0);document.getElementById('queueToggle').click()};
  root.querySelector('#shuffleArtistTracks').onclick=()=>playFromQueue([...tracks].sort(()=>Math.random()-.5),0);
  root.querySelector('#buildArtistStack').onclick=()=>{
    if(createPlaylistFromTracks(active.name,tracks)){
      toast('Playlist created');
      window.dispatchEvent(new CustomEvent('velvet:library-changed'));
    }
  };
  function draw(){
    root.querySelectorAll('.voiceButtons button:not(#toggleArtistPin)').forEach(el=>el.disabled=!tracks.length);
    root.querySelector('.song-list').innerHTML=tracks.map(songRow).join('');
  }
  draw();
  const find=data=>tracks.find(t=>t.videoId===data.video);
  bindSongRowActions(root,{
    'play-track':(_,data)=>{const i=tracks.indexOf(find(data));if(i>=0)playFromQueue(tracks,i)},
    'toggle-like':(_,data)=>window.dispatchEvent(new CustomEvent('velvet:toggle-like',{detail:{track:find(data)}})),
    'add-playlist':(_,data)=>window.dispatchEvent(new CustomEvent('velvet:playlist-pick',{detail:{track:find(data)}}))
  });
  fetchLiveTracks(active.name+' official music video',10).then(items=>{
    if(root.artistVersion!==version || !root.isConnected)return;
    tracks=dedupeTracks([...tracks,...items]);
    const frame=root.querySelector('.portrait');
    if(!active.image && tracks.length){
      const img=new Image();img.alt='';img.src=getTrackArtwork(tracks[0]);frame.append(img);
    }
    root.querySelector('[role=status]').textContent=tracks.length?'':'No tracks available right now.';
    draw();
  });
}

