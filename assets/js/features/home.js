import { state, refreshLibraryState } from '../core/state.js';
import { playFromQueue } from '../core/player.js';
import { catalogTracks, stations, getStationTracks } from '../core/catalog.js';
import { escapeHtml as esc, getTrackArtwork } from '../ui/templates.js';

function shelf(title,tracks){
  return '<section><h2>'+title+'</h2><div class="covers">'+tracks.map((t,i)=>
    '<button data-slot="'+i+'"><img loading="lazy" alt="" src="'+esc(getTrackArtwork(t))+'"><strong>'+esc(t.title)+'</strong><span>'+esc(t.artist)+'</span></button>'
  ).join('')+'</div></section>';
}

export function mountHomePage(root){
  const index = stations.findIndex(s=>s.name==='Slow Jams');
  const mix = index>=0 && getStationTracks(index).length ? getStationTracks(index) : catalogTracks;
  function render(){
    if(!document.body.classList.contains('page-home')) return;
    const rows = [[state.recent.length?'Recently played':'Velvet picks',state.recent.length?state.recent.slice(0,10):catalogTracks.slice(0,10)]];
    if(state.recent.length) rows.push(['Velvet picks',catalogTracks.filter(t=>!state.recent.some(r=>r.videoId===t.videoId)).slice(0,10)]);
    if(state.liked.length) rows.push(['On repeat',state.liked.slice(0,10)]);
    for(const name of ['Neo Soul','90s R&B','Late Night Drive']){
      const n=stations.findIndex(s=>s.name===name);
      if(n>=0 && getStationTracks(n).length) rows.push([esc(name),getStationTracks(n).slice(0,10)]);
    }
    root.innerHTML='<div class="midhome"><div class="feature"><h1>After Hours</h1><p>VELVET RADIO</p><span>Slow jams and late-night R&amp;B</span><button>View mix ↗</button></div>'+rows.map(row=>shelf(...row)).join('')+'</div>';
    root.querySelectorAll('img').forEach(img=>img.onerror=()=>img.removeAttribute('src'));
    root.querySelector('.feature button').onclick=()=>{playFromQueue(mix,0);document.getElementById('queueToggle').click()};
    root.querySelectorAll('.covers').forEach((el,i)=>{
      el.onclick=e=>{
        const button=e.target.closest('button');
        if(button) playFromQueue(rows[i][1],Number(button.dataset.slot));
      };
    });
  }
  if(!root.midBound){
    root.midBound=true;
    window.addEventListener('velvet:library-changed',render);
    window.addEventListener('storage',()=>{refreshLibraryState();render()});
  }
  render();
}




