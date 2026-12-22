import { stations, getStationTracks, getStationVisual } from '../core/catalog.js';
import { fetchSongs } from '../core/youtube.js';
import { playFromQueue, togglePlay } from '../core/player.js';
import { createPlaylistFromTracks, isFavoriteStation, isLiked, pushRecentStation, state, toggleFavoriteStation } from '../core/state.js';
import { escapeHtml as esc, getTrackArtwork, icon } from '../ui/templates.js';
import { bindSongRowActions, resolveTrack, toast } from '../core/ui.js';
function normalizeMatchText(value = '') {
  return String(value || '')
    .toLowerCase()
    .replace(/&amp;/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactMatchText(value = '') {
  return normalizeMatchText(value).replace(/\s+/g, '');
}

function matchesStationTerm(haystack = '', term = '') {
  const normalizedTerm = normalizeMatchText(term);
  if (!normalizedTerm) return false;

  const compactTerm = normalizedTerm.replace(/\s+/g, '');
  const normalizedHaystack = normalizeMatchText(haystack);
  const compactHaystack = compactMatchText(haystack);

  return normalizedHaystack.includes(normalizedTerm) || compactHaystack.includes(compactTerm);
}

function filterStationLiveTracks(tracks = [], station = {}, localTracks = []) {
  const matchTerms = Array.isArray(station.matchTerms) ? station.matchTerms : [];
  const localArtists = localTracks.map(track => track?.artist).filter(Boolean);
  const terms = [...new Set([...matchTerms, ...localArtists].map(normalizeMatchText).filter(Boolean))];
  const blockedTerms = ['playlist', 'full album', 'full mixtape', 'slowed', 'reverb', 'karaoke', 'instrumental', '8d', 'sped up', 'loop'];

  return tracks.filter(track => {
    const haystack = `${track?.title || ''} ${track?.artist || ''}`;
    const normalizedHaystack = normalizeMatchText(haystack);
    if (!normalizedHaystack) return false;

    if (blockedTerms.some(term => normalizedHaystack.includes(term))) {
      return false;
    }

    if (!terms.length) {
      return true;
    }

    return terms.some(term => matchesStationTerm(haystack, term));
  });
}

function isStationsRoute() {
  const fileName = window.location.pathname.split('/').pop() || 'index.html';
  return fileName === 'stations.html';
}

function getActiveQueueTrack(queue = []) {
  const activeIndex = queue.findIndex(track => track.videoId === state.currentTrack?.videoId);
  if (activeIndex >= 0) {
    return { track: queue[activeIndex], index: activeIndex, isCurrent: true };
  }

  return { track: queue[0] || null, index: 0, isCurrent: false };
}

let hashListenerBound = false;

export async function renderStationsPage(container) {
  if (!container) return;

  const requestedHash = location.hash; const hashMatch = window.location.hash.match(/station-(\d+)/);
  const activeIndex = hashMatch && stations[Number(hashMatch[1])] ? Number(hashMatch[1]) : 0;
  const station = stations[activeIndex] || stations[0];
  pushRecentStation(activeIndex);
  const localTracks = getStationTracks(activeIndex);
  const liveCache = container.__velvetStationLiveCache || new Map();
  container.__velvetStationLiveCache = liveCache;
  const liveCount = Number.isFinite(station.liveCount)
    ? Math.max(0, station.liveCount)
    : (localTracks.length ? 4 : 8);

  let liveTracks = liveCache.get(activeIndex);
  if (!liveTracks) {
    try {
      if (!liveCount) {
        liveTracks = [];
      } else {
        const fetchedTracks = await fetchSongs(station.query, Math.max(liveCount * 2, liveCount));
        const filteredTracks = filterStationLiveTracks(fetchedTracks, station, localTracks);

        if (localTracks.length) {
          liveTracks = filteredTracks.slice(0, liveCount);
        } else {
          liveTracks = (filteredTracks.length ? filteredTracks : fetchedTracks).slice(0, liveCount);
        }
      }
    } catch (_err) {
      liveTracks = [];
    }

    liveCache.set(activeIndex, liveTracks);
  }

  const queue = [
    ...localTracks.filter(track => track && track.videoId),
    ...liveTracks.filter(track =>
      track &&
      track.videoId &&
      !localTracks.some(local => local.videoId === track.videoId)
    )
  ];
  if (!isStationsRoute() || location.hash !== requestedHash) return;
  const current = getActiveQueueTrack(queue);
  const routePlaylistName = station.name;
  const pinned = isFavoriteStation(activeIndex);
  const disabled = queue.length ? '' : 'disabled';
  const oldLeft = container.querySelector('.dial')?.scrollLeft || 0;
  container.innerHTML = `
    <section class="radio">
      <div class="choices"><a href="artists.html">Browse artists ↗</a><a href="index.html#moods">Mood mixes</a></div><div class="dialHead"><h1>Stations</h1>
        <button aria-label="Previous stations" id="dialBack">‹</button>
        <button aria-label="More stations" id="dialNext">›</button>
      </div>
      <div class="dial" aria-label="Browse stations">
        ${stations.map((item,i)=>`
          <button data-action="open-station" data-index="${i}" aria-pressed="${activeIndex===i}">
            ${getStationVisual(i)?`<img alt="" src="${esc(getStationVisual(i))}">`:''}
            <span>${isFavoriteStation(i)?'♥ ':''}${esc(item.name)}</span>
          </button>`).join('')}
      </div>
      <div class="tuned">
        <div><h2>${esc(station.name)}</h2><p>${esc(station.description || station.query)}</p></div>
        <div class="tuneActions">
          <button id="playActiveStation" ${disabled}>${current.isCurrent && state.isPlaying?'Ⅱ Pause':'▶ Play'}</button>
          <button id="shuffleActiveStation" ${disabled}>Shuffle</button>
          <button id="stepActiveStation" ${disabled}>Next</button>
          <button id="toggleStationPin" aria-pressed="${pinned}">${pinned?'♥ Saved':'♡ Save'}</button>
          <button id="buildStationStack" ${disabled}>+ Playlist</button>
        </div>
      </div>
      <h3>${queue.length ? 'Station tracks' : 'No tracks available. Try another station.'}</h3>
      ${queue.map((t,i)=>`
        <div class="radioTrack ${current.isCurrent && current.index===i?'playing':''}">
          <button data-action="play-track" data-index="${i}" data-video="${esc(t.videoId)}">
            <img src="${esc(getTrackArtwork(t))}" alt="">
            <span><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span>
          </button>
          <button aria-label="Like ${esc(t.title)}" data-action="toggle-like" class="btn-icon ${isLiked(t.videoId)?'on':''}" data-video="${esc(t.videoId)}">${icon('heart')}</button>
          <button aria-label="Add ${esc(t.title)} to playlist" data-action="add-playlist" data-video="${esc(t.videoId)}">${icon('plus')}</button>
        </div>`).join('')}
    </section>`;
  const dial = container.querySelector('.dial');
  dial.scrollLeft = oldLeft;
  const selected = dial.querySelector('[aria-pressed=true]');
  const offset = selected.getBoundingClientRect().left - dial.getBoundingClientRect().left;
  if(offset < 0 || offset + selected.offsetWidth > dial.clientWidth)
    dial.scrollLeft += offset - (dial.clientWidth-selected.offsetWidth)/2;
  for(const [id,direction] of [['dialBack',-1],['dialNext',1]]){
    document.getElementById(id).onclick=()=>dial.scrollBy({left:direction*dial.clientWidth*.85,behavior:'smooth'});
  }
  container.querySelectorAll('.radio img').forEach(img=>img.onerror=()=>img.style.visibility='hidden');

  const rerenderStation = () => {
    if (isStationsRoute()) {
      renderStationsPage(container);
    }
  };

  const playSelectedStation = async () => {
    if (!queue.length) return;

    if (current.isCurrent) {
      await togglePlay();
    } else {
      await playFromQueue(queue, current.index);
    }

    rerenderStation();
  };

  const stepStationQueue = async () => {
    if (!queue.length) return;

    const nextIndex = current.isCurrent
      ? (current.index + 1) % queue.length
      : 0;

    await playFromQueue(queue, nextIndex);
    rerenderStation();
  };

  const shuffleStationQueue = async () => {
    if (!queue.length) return;

    const shuffled = queue.slice().sort(() => Math.random() - 0.5);
    await playFromQueue(shuffled, 0);
    rerenderStation();
  };

  document.getElementById('playActiveStation')?.addEventListener('click', playSelectedStation);
  document.getElementById('stepActiveStation')?.addEventListener('click', stepStationQueue);
  document.getElementById('shuffleActiveStation')?.addEventListener('click', shuffleStationQueue);
  document.getElementById('buildStationStack')?.addEventListener('click', () => {
    const playlist = createPlaylistFromTracks(routePlaylistName, queue);
    if (!playlist) return;
    toast('Playlist created');
    window.dispatchEvent(new CustomEvent('velvet:library-changed'));
  });
  document.getElementById('toggleStationPin')?.addEventListener('click', () => {
    const pinned = toggleFavoriteStation(activeIndex);
    toast(pinned ? 'Station saved' : 'Station removed');
    window.dispatchEvent(new CustomEvent('velvet:stations-changed'));
    rerenderStation();
  });

  bindSongRowActions(container, {
    'play-track': async (event, data) => {
      event.preventDefault();
      const index = Number(data.index);
      if (Number.isNaN(index)) return;
      await playFromQueue(queue, index);
      rerenderStation();
    },

    'toggle-like': (event, data) => {
      event.preventDefault();
      event.stopPropagation();

      const track = queue.find(item => item.videoId === data.video) || resolveTrack(data.video);
      if (!track) return;

      window.dispatchEvent(new CustomEvent('velvet:toggle-like', { detail: { track } }));
    },

    'add-playlist': (event, data) => {
      event.preventDefault();
      event.stopPropagation();

      const track = queue.find(item => item.videoId === data.video) || resolveTrack(data.video);
      if (!track) return;

      window.dispatchEvent(new CustomEvent('velvet:playlist-pick', { detail: { track } }));
    },

    'open-station': (event, data) => {
      event.preventDefault();

      const nextIndex = Number(data.index);
      if (Number.isNaN(nextIndex)) return;

      const nextHash = `#station-${nextIndex}`;

      if (window.location.hash === nextHash) {
        renderStationsPage(container);
      } else {
        window.location.hash = nextHash;
      }
    }
  });

  if (!hashListenerBound) {
    window.addEventListener('hashchange', () => {
      if (isStationsRoute()) {
        renderStationsPage(container);
      }
    });
    hashListenerBound = true;
  }
}



