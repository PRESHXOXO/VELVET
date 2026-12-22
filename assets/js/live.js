// Station names and sources from https://www.181.fm/codes
const stations = [
 ['90srnb','90’s R&B','R&B & soul','90s RnB'],
 ['power','Power 181','Pop & hits','Top 40'],
 ['jazzmix','Jazz Mix','Jazz & blues','Jazz'],
 ['oldschool','Old School','R&B & soul','Classic hip-hop / RnB'],
 ['eagle','The Eagle','Rock','Classic rock'],
 ['chilled','Chilled Out','Dance & chill','Downtempo'],
 ['rnb','True R&B','R&B & soul','Contemporary RnB'],
 ['kickincountry','Kickin’ Country','Country','Country'],
 ['energy98','Energy 98','Dance & chill','Dance'],
 ['soul','Soul','R&B & soul','Soul classics'],
 ['awesome80s','Awesome 80’s','Pop & hits','80s pop'],
 ['90salt','90’s Alternative','Rock','90s alternative'],
 ['beat','The Beat','R&B & soul','Hip-hop / RnB'],
 ['frontporch','Front Porch','Country','Bluegrass'],
 ['technoclub','Techno Club','Dance & chill','Electronic'],
 ['blues','True Blues','Jazz & blues','Blues'],
 ['classical','Classical Music','Classical','Classical'],
 ['90sdance','90’s Dance','Dance & chill','90s club']
].map(([id,name,group,genre],i)=>({id,name,group,genre,i}));
const $=id=>document.getElementById(id);
const audio=document.querySelector('audio'),dock=document.querySelector('footer');
function read(key){
  try{return JSON.parse(localStorage.getItem('live.'+key))||[]}catch{return []}
}
function save(key,list){
  try{localStorage.setItem('live.'+key,JSON.stringify(list))}catch{}
}
let favorites=read('favorites'),recent=read('recent'),group='All',current=null,attempt=0;
const compact=s=>s.toLowerCase().replace(/r(&|n)b/g,'rnb').replace(/[^a-z0-9]/g,'');
function matches(){
  const base=group==='Recent'?recent.map(id=>stations.find(s=>s.id===id)).filter(Boolean):stations;
  return base.filter(s=>(group==='All'||group==='Recent'||s.group===group||(group==='Favorites'&&favorites.includes(s.id)))&&
    compact(s.name+' '+s.genre).includes(compact($('query').value)));
}
for(const label of ['All','Favorites','Recent',...new Set(stations.map(s=>s.group))]){
  const btn=document.createElement('button');
  btn.textContent=label;
  btn.onclick=()=>{group=label;render()};
  $('filters').append(btn);
}
function render(){
  for(const btn of $('filters').children)btn.setAttribute('aria-pressed',btn.textContent===group);
  const list=matches();
  $('empty').hidden=!!list.length;
  $('empty').textContent=$('query').value?'No matches. Try another station or filter.':group==='Favorites'?'Tap the heart on a station to save it here.':'Stations you play will appear here.';
  $('shuffle').disabled=!list.length;
  $('stations').replaceChildren();
  for(const s of list){
    const item=document.createElement('article'),liked=favorites.includes(s.id);
    const on=current===s&&!audio.paused;
    item.classList.toggle('on',on);
    item.innerHTML=`<button class="station" aria-label="${on?'Pause':'Play'} ${s.name}">
      <span class="record" aria-hidden="true"><span>${on?'Ⅱ':'▶'}</span></span>
      <span><strong>${s.name}</strong><small>${on?"● LIVE · ":""}${s.genre}</small></span>
    </button><button class="heart" aria-label="Favorite ${s.name}" aria-pressed="${liked}">${liked?'♥':'♡'}</button>`;
    item.style.setProperty('--tone',String([349,24,202,275,169,222,338,40,277,19,314,197,355,36,231,190,42,328][s.i]));
    item.firstElementChild.onclick=()=>choose(s);
    item.lastElementChild.onclick=()=>{
      favorites=liked?favorites.filter(id=>id!==s.id):[s.id,...favorites];
      save('favorites',favorites);render();
    };
    $('stations').append(item);
  }
  $('tune').textContent=current===stations[0]&&!audio.paused?'Ⅱ　Pause 90’s R&B':'▶　Play 90’s R&B';
}
function choose(s){
  if(!s)return;
  if(current===s&&!audio.paused){audio.pause();return}
  current=s;
  const token=++attempt;
  $('name').textContent=s.name;
  $('status').textContent='Connecting…';
  dock.hidden=false;
  audio.src='https://listen.181fm.com/181-'+s.id+'_128k.mp3';
  audio.play().catch(()=>{
    if(token===attempt)$('status').textContent='Unable to connect. Tap the station to retry.';
  });
  render();
}
audio.onplaying=()=>{
  if(!current)return;
  $('status').textContent='● Live';
  recent=[current.id,...recent.filter(id=>id!==current.id)].slice(0,10);
  save('recent',recent);
  if('mediaSession' in navigator&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:current.name,artist:'181.FM',album:'Velvet Live Radio'});
  render();
};
audio.onwaiting=()=>{if(!audio.paused)$('status').textContent='Buffering…'};
audio.onpause=()=>{if(audio.paused){$('status').textContent='Paused';render()}};
audio.onerror=()=>{if(current){$('status').textContent='Stream unavailable. Try another station.';render()}};
function stop(){
  current=null;attempt++;audio.pause();audio.removeAttribute('src');audio.load();dock.hidden=true;render();
}
$('stop').onclick=stop;
$('tune').onclick=()=>choose(stations[0]);
$('query').oninput=render;
$('shuffle').onclick=()=>{
  const list=matches().filter(s=>s!==current);
  choose(list[Math.floor(Math.random()*list.length)]||matches()[0]);
};
document.querySelectorAll('a[target]').forEach(a=>a.addEventListener('click',stop));
window.addEventListener('pagehide',stop);
render();

