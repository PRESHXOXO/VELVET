import {bindRadio} from '../radio.js';
import {state,refreshLibraryState} from '../core/state.js';
import {playFromQueue} from '../core/player.js';
import {catalogTracks,stations,getStationTracks} from '../core/catalog.js';
import {escapeHtml as esc,getTrackArtwork} from '../ui/templates.js';
import {menu,mixes,tracks,preferences,profile,search} from '../lounge.js';

export function mountHomePage(root){
 function render(){
 if(!document.body.classList.contains('page-home'))return;
 const picks=profile();
 const selected=stations.flatMap((s,i)=>picks.includes(s.name)?getStationTracks(i):[]);
 const artists=new Set([...picks,...state.liked.map(t=>t.artist),...state.recent.slice(0,5).map(t=>t.artist)]);
 const made=[...new Map([...catalogTracks.filter(t=>artists.has(t.artist)),...selected].map(t=>[t.videoId,t])).values()];
 const day=Math.floor(Date.now()/86400000);

 const hour=new Date().getHours();
 const spot=catalogTracks[day%catalogTracks.length];
 root.innerHTML=`<div class="midhome"><div class="feature"><h1>Velvet Radio</h1><p>LIVE · 181.FM</p><span>Keep listening when you switch tabs.</span><div class="radioActions"><button data-broadcast>▶　Play radio</button><button data-tuner>Stations</button></div></div>
 <div class="welcome">Good ${hour<12?'morning':hour<18?'afternoon':'evening'}<button>${picks.length?'Edit taste':'Make it yours'} ↗</button></div></div>`;
 const box=root.firstChild;
 bindRadio(box.querySelector('[data-broadcast]'));
 box.querySelector('.welcome').insertAdjacentHTML('afterend','<div class="discoverNote"><button id="ownSongs">My Audio</button> for your own background queue · YouTube selections pause outside Velvet.</div>');
 box.querySelector('#ownSongs').onclick=()=>document.querySelector('#audioOpen').click();
 box.querySelector('.welcome button').onclick=()=>preferences(render);
 function shelf(name,list){
 if(!list.length)return;
 const section=document.createElement('section');box.append(section);
 section.innerHTML='<h2>'+esc(name)+'</h2><div class="covers">'+list.slice(0,12).map(t=>`<div class="tile"><button><img loading="lazy" alt="" src="${esc(getTrackArtwork(t))}"><strong>${esc(t.title)}</strong><span>${esc(t.artist)}</span></button><button aria-label="Options for ${esc(t.title)}">•••</button></div>`).join('')+'</div>';
 section.querySelectorAll('.tile').forEach((el,i)=>{el.firstChild.onclick=()=>playFromQueue(list,i);el.lastChild.onclick=()=>menu(list[i])});
 }
 shelf('Jump back in',state.recent);
 shelf(made.length?'Made for you':'Velvet picks',made.length?made:catalogTracks);
 box.insertAdjacentHTML('beforeend',`<section><h2>YouTube mixes</h2><div class="silks" id="moods">${mixes.map((m,i)=>`<button style="--h:${[346,12,294,32,206,331,17,27,264,354][i]}" aria-label="Play ${m}"><small>VELVET　 /　0${i}</small>${m}<span>${['Late night','Intimate','Unwind','Slow morning','On the road','In your feelings','Party','Neo-soul','Y2K','Confidence'][i]}　▶</span></button>`).join('')}</div></section>
 <a class="air" href="live.html">●　On air now　 ·　 Live radio ↗</a>`);
 if(location.hash==='#moods')requestAnimationFrame(()=>box.querySelector('.silks').scrollIntoView({block:'center'}));
 box.querySelectorAll('.silks button').forEach((b,i)=>b.onclick=()=>playFromQueue(tracks(i),0));
 shelf('Velvet essentials',getStationTracks(1));
 shelf('Artist spotlight · '+spot.artist,catalogTracks.filter(t=>t.artist===spot.artist));
 box.insertAdjacentHTML('beforeend','<a class="moreArtist" href="'+search(spot.artist)+'">More from '+esc(spot.artist)+' →</a>');
 shelf('From the vault',catalogTracks.filter(t=>+t.year&&+t.year<2000));
 shelf('Newest in the collection',[...catalogTracks].sort((a,b)=>Number(b.year||0)-Number(a.year||0)));
 shelf('Your favorites',state.liked);
 }
 if(!root.midBound){root.midBound=true;window.addEventListener('velvet:library-changed',render);window.addEventListener('storage',()=>{refreshLibraryState();render()})}
 render();
}
