import {choices} from '../lounge.js';
import { getSearchResults, getLocalSearchSnapshot, normalizeQuery } from '../core/search.js';
import { playFromQueue } from '../core/player.js';
import { createPlaylistFromTracks } from '../core/state.js';
import { songRow } from '../ui/templates.js';
import { bindSongRowActions, toast } from '../core/ui.js';

const RECENT_SEARCHES_KEY = 'vlv_recent_searches';
const SAVED_SEARCHES_KEY = 'vlv_saved_searches';
const SEARCH_FILTERS = ['all', 'catalog', 'live', 'artists', 'stations'];

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getQuery(){
  const params = new URLSearchParams(window.location.search);
  return normalizeQuery(params.get('q') || '');
}

function readSearchCollection(key) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || '[]');
    if (!Array.isArray(parsed)) return [];

    const seen = new Set();
    return parsed
      .map(normalizeQuery)
      .filter(Boolean)
      .filter(item => {
        const normalized = item.toLowerCase();
        if (seen.has(normalized)) return false;
        seen.add(normalized);
        return true;
      })
      .slice(0, 8);
  } catch {
    return [];
  }
}

function writeSearchCollection(key, values) {
  window.localStorage.setItem(key, JSON.stringify(values));
}

function pushRecentSearch(query) {
  const normalized = normalizeQuery(query);
  if (!normalized) return readSearchCollection(RECENT_SEARCHES_KEY);

  const next = [
    normalized,
    ...readSearchCollection(RECENT_SEARCHES_KEY).filter(item => item.toLowerCase() !== normalized.toLowerCase())
  ].slice(0, 8);

  writeSearchCollection(RECENT_SEARCHES_KEY, next);
  return next;
}

function toggleSavedSearch(query) {
  const normalized = normalizeQuery(query);
  const current = readSearchCollection(SAVED_SEARCHES_KEY);
  if (!normalized) return { saved: false, values: current };

  const exists = current.some(item => item.toLowerCase() === normalized.toLowerCase());
  const next = exists
    ? current.filter(item => item.toLowerCase() !== normalized.toLowerCase())
    : [normalized, ...current.filter(item => item.toLowerCase() !== normalized.toLowerCase())].slice(0, 8);

  writeSearchCollection(SAVED_SEARCHES_KEY, next);
  return { saved: !exists, values: next };
}

function isSavedSearch(query, savedSearches = []) {
  const normalized = normalizeQuery(query).toLowerCase();
  return Boolean(normalized) && savedSearches.some(item => item.toLowerCase() === normalized);
}

function searchFilterButton(filter, label, count, activeFilter) {
  return `
    <button class="search-filter${activeFilter === filter ? ' is-active' : ''}" type="button" data-action="set-search-filter" data-filter="${filter}">
      <span>${label}</span>
      <strong>${count}</strong>
    </button>
  `;
}

function searchQueryChip(query, saved = false) {
  return `
    <button class="search-query-chip${saved ? ' is-saved' : ''}" type="button" data-action="run-search-query" data-query="${escapeHtml(query)}">
      ${escapeHtml(query)}
    </button>
  `;
}

function renderSearchState(container, results, { loading = false, activeFilter = 'all', recentSearches = [], savedSearches = [] } = {}) {
  const { query, matches, liveTracks } = results;
  const totalArtists = matches.artists.length;
  const totalStations = matches.stations.length;
  const totalCatalogTracks = matches.tracks.length;
  const totalLiveTracks = liveTracks.length;
  const filterButtons = [
    searchFilterButton('all', 'All', totalArtists + totalStations + totalCatalogTracks + totalLiveTracks, activeFilter),
    searchFilterButton('catalog', 'Songs', totalCatalogTracks, activeFilter),
    searchFilterButton('live', 'YouTube', totalLiveTracks, activeFilter),
    searchFilterButton('artists', 'Artists', totalArtists, activeFilter),
    searchFilterButton('stations', 'Stations', totalStations, activeFilter)
  ].join('');
  const showArtists = activeFilter === 'all' || activeFilter === 'artists';
  const showStations = activeFilter === 'all' || activeFilter === 'stations';
  const showCatalog = activeFilter === 'all' || activeFilter === 'catalog';
  const showLive = activeFilter === 'all' || activeFilter === 'live';
  const savedSearch = isSavedSearch(query, savedSearches);
  const queryBanksMarkup = (savedSearches.length || recentSearches.length) ? `
    <div class="search-query-banks">
      ${savedSearches.length ? `
        <div class="search-query-bank">
          <div class="search-query-bank-head">
            <span class="panel-kicker">Saved searches</span>
            <p class="section-copy">Saved searches</p>
          </div>
          <div class="search-query-bank-chips">
            ${savedSearches.map(item => searchQueryChip(item, true)).join('')}
          </div>
        </div>
      ` : ''}
      ${recentSearches.length ? `
        <div class="search-query-bank">
          <div class="search-query-bank-head">
            <span class="panel-kicker">Recent passes</span>
            <p class="section-copy">Recent searches</p>
          </div>
          <div class="search-query-bank-chips">
            ${recentSearches.map(item => searchQueryChip(item)).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  ` : '';

  if(!query){
    container.innerHTML='<section class="instant"><h1>Search</h1><p>Find a song, artist or station.</p>'+queryBanksMarkup+'<h2>Explore Velvet</h2>'+choices()+'</section>';
    return;
  }
  const blocks=[];
  const best=matches.artists.find(a=>a.name.toLowerCase()===query.toLowerCase());
  if(showArtists&&best)blocks.push('<a class="air" href="artists.html#artist-'+encodeURIComponent(best.slug)+'">Artist　 ·　'+escapeHtml(best.name)+' ↗</a>');
  if(showCatalog && totalCatalogTracks) blocks.push(`<h2>Songs</h2><div class="song-list">${matches.tracks.map(songRow).join('')}</div>`);
  if(showLive && totalLiveTracks) blocks.push(`<h2>YouTube</h2><div class="song-list">${liveTracks.map(songRow).join('')}</div>`);
  if(showArtists && totalArtists) blocks.push(`<h2>Artists</h2><div class="findActions">${matches.artists.map(a=>`<a href="artists.html#artist-${escapeHtml(a.slug)}">${escapeHtml(a.name)}</a>`).join('')}</div>`);
  if(showStations && totalStations) blocks.push(`<h2>Stations</h2><div class="findActions">${matches.stations.map(e=>`<a href="stations.html#station-${e.index}">${escapeHtml(e.station.name)}</a>`).join('')}</div>`);
  container.innerHTML=`<section class="instant">
    <div class="findActions">${filterButtons}</div>
    <div class="findActions">
      <button data-action="toggle-save-search">${savedSearch?'Unsave search':'Save search'}</button>
      ${results.combinedTracks.length?'<button data-action="build-search-stack">+ Create playlist</button>':''}
    </div>
    <p role="status">${loading?'Searching YouTube…':blocks.length?'':'No matches. Try another song or artist.'}</p>
    ${blocks.join('')}
  </section>`;
}
export function mountSearchPage(container, {typing = false} = {}){
  if (!container) return;

  const requestToken = (container.__velvetSearchRequestToken || 0) + 1;
  container.__velvetSearchRequestToken = requestToken;
  let currentResults = getLocalSearchSnapshot(getQuery());
  let activeFilter = 'all';
  let recentSearches = readSearchCollection(RECENT_SEARCHES_KEY);
  let savedSearches = readSearchCollection(SAVED_SEARCHES_KEY);

  const render = (options = {}) => {
    renderSearchState(container, currentResults, {
      ...options,
      activeFilter,
      recentSearches,
      savedSearches
    });

    bindSongRowActions(container, {
      'set-search-filter': (_event, data) => {
        const nextFilter = data.filter || 'all';
        if (!SEARCH_FILTERS.includes(nextFilter) || nextFilter === activeFilter) return;
        activeFilter = nextFilter;
        render();
      },
      'run-search-query': (_event, data) => {
        const query = normalizeQuery(data.query);
        if (!query) return;
        window.dispatchEvent(new CustomEvent('velvet:navigate', { detail: { href: `search.html?q=${encodeURIComponent(query)}` } }));
      },
      'toggle-save-search': () => {
        if (!currentResults.query) return;
        const update = toggleSavedSearch(currentResults.query);
        savedSearches = update.values;
        toast(update.saved ? 'Search saved' : 'Search removed');
        render();
      },
      'build-search-stack': () => {
        if (!currentResults.combinedTracks?.length) return;
        const playlist = createPlaylistFromTracks(`${currentResults.query || 'Velvet'} Search`, currentResults.combinedTracks.slice(0, 20));
        if (!playlist) return;
        toast('Playlist created');
        window.dispatchEvent(new CustomEvent('velvet:library-changed'));
      },
      'open-first-station': (_event, data) => {
        if (data.index == null) return;
        window.dispatchEvent(new CustomEvent('velvet:navigate', { detail: { href: `stations.html#station-${data.index}` } }));
      },
      'play-track': (_event, data) => {
        const queue = currentResults.combinedTracks || [];
        const trackIndex = queue.findIndex(track => track.videoId === data.video);
        if (trackIndex >= 0) {
          playFromQueue(queue, trackIndex);
        }
      },
      'toggle-like': (_event, data) => {
        const track = (currentResults.combinedTracks || []).find(item => item.videoId === data.video);
        if (!track) return;
        window.dispatchEvent(new CustomEvent('velvet:toggle-like', { detail: { track } }));
      },
      'add-playlist': (_event, data) => {
        const track = (currentResults.combinedTracks || []).find(item => item.videoId === data.video);
        if (!track) return;
        window.dispatchEvent(new CustomEvent('velvet:playlist-pick', { detail: { track } }));
      },
      'open-station': (_event, data) => {
        window.dispatchEvent(new CustomEvent('velvet:navigate', { detail: { href: `stations.html#station-${data.index}` } }));
      },
      'open-artist': (_event, data) => {
        window.dispatchEvent(new CustomEvent('velvet:navigate', { detail: { href: `artists.html#artist-${data.slug}` } }));
      }
    });
  };

  async function updateQuery(rawQuery) {
    const query = normalizeQuery(rawQuery);
    if (query && !typing) {
      recentSearches = pushRecentSearch(query);
    }
    savedSearches = readSearchCollection(SAVED_SEARCHES_KEY);

    currentResults = getLocalSearchSnapshot(query);
    render({ loading: Boolean(query) });

    if (!query) {
      return;
    }

    if (typing) {
      await new Promise(resolve=>setTimeout(resolve,380));
      if (!container.isConnected || container.__velvetSearchRequestToken !== requestToken) return;
    }
    const resolved = await getSearchResults(query, { liveLimit: 12 });
    if (container.__velvetSearchRequestToken !== requestToken) return;

    currentResults = resolved;
    render();
  }

  updateQuery(currentResults.query);
}


