import { initPlayer, playFromQueue, refreshPlayer } from './core/player.js';
import { getLocalSearchSnapshot, getSearchPreview, getSearchResults, normalizeQuery } from './core/search.js';
import { initGlobalUi, resolveTrack } from './core/ui.js';
import { state, isLiked, toggleLike } from './core/state.js';
import { mountHomePage } from './features/home.js';
import { renderArtistsPage } from './features/artists.js';
import { mountLibraryPage } from './features/library.js';
import { mountSearchPage } from './features/search.js';
import { renderStationsPage } from './features/stations.js';

const ROUTES = {
  home: {
    path: 'index.html',
    bodyClass: 'page-velvet page-home',
    title: 'Velvet | Home',
    description: 'Velvet home view with a Nano-grade now playing stage, acrylic vinyl motion, and deep-black device materials.',
    brandNote: 'A private streaming device for after-hours R&B, soul, and candy-red detail.',
    sidebarKicker: 'Now Playing',
    sidebarCopy: 'Album art leads, the controls stay tactile, and the rest of the room disappears behind the track.',
    overline: 'Velvet Private Device',
    searchPlaceholder: 'Search titles, artists, albums, or suites',
    render: mountHomePage
  },
  stations: {
    path: 'stations.html',
    bodyClass: 'page-velvet page-stations',
    title: 'Velvet | Stations',
    description: 'Velvet stations view with sharp genre suites, restrained glass, and a premium chamber player.',
    brandNote: 'Genre suites, matte-black surfaces, and one active chamber tuned like a private deck.',
    sidebarKicker: 'Browse / Stations',
    sidebarCopy: 'Each suite reads like a collectible module: crisp copy, art-first previews, and one active chamber.',
    overline: 'Velvet Suite Deck',
    searchPlaceholder: 'Search titles, artists, albums, or suites',
    render: renderStationsPage
  },
  search: {
    path: 'search.html',
    bodyClass: 'page-velvet page-search',
    title: 'Velvet | Search',
    description: 'Velvet search view with thumbnail-first results, restrained hardware surfaces, and crisp dark-room hierarchy.',
    brandNote: 'Search the archive like a premium device: thin controls, thumbnail-first results, and no wasted chrome.',
    sidebarKicker: 'Search',
    sidebarCopy: 'Results stay readable and immediate, with local matches forward and live pulls behind them.',
    overline: 'Velvet Search',
    searchPlaceholder: 'Search titles, artists, albums, or suites',
    render: mountSearchPage
  },
  artists: {
    path: 'artists.html',
    bodyClass: 'page-velvet page-artists',
    title: 'Velvet | Artists',
    description: 'Velvet artist view with a portrait-led selector rail, crisp detailing, and a premium black-device shell.',
    brandNote: 'Portrait-led discovery, hairline dividers, and one featured voice at a time.',
    sidebarKicker: 'Artists',
    sidebarCopy: 'Treat each artist like a collectible portrait: one voice forward, everything else in support.',
    overline: 'Velvet Voice Index',
    searchPlaceholder: 'Search artists, tracks, and mood lanes',
    render: renderArtistsPage
  },
  library: {
    path: 'library.html',
    bodyClass: 'page-velvet page-library',
    title: 'Velvet | Library',
    description: 'Velvet library view with private stacks, crisp tabs, and a premium black-device memory vault.',
    brandNote: 'Likes, stacks, and recently played tracks presented like refined hardware memory.',
    sidebarKicker: 'Library',
    sidebarCopy: 'The library should feel precise and collectible, not bulky or dashboard-like.',
    overline: 'Velvet Memory Vault',
    searchPlaceholder: 'Search titles, artists, albums, or suites',
    render: mountLibraryPage
  }
};

const routeRuntime = {
  initialized: false,
  activePage: null,
  pageRoot: null,
  routeRoots: new Map(),
  closePreview: () => {},
  searchInput: null
};

const LUXURY_STYLESHEET_FILE = 'assets/css/luxury-redesign.css';
const NANO_STYLESHEET_FILE = 'assets/css/nano-redesign.css';

function ensureLuxuryStylesheet() {
  const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).find(link =>
    (link.getAttribute('href') || '').includes('luxury-redesign.css')
  );

  if (existing) {
    existing.dataset.velvetLuxury = 'true';
    return;
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = LUXURY_STYLESHEET_FILE;
  link.dataset.velvetLuxury = 'true';

  const anchor = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).slice(-1)[0];
  if (anchor?.parentNode) {
    anchor.insertAdjacentElement('afterend', link);
  } else {
    document.head.append(link);
  }
}

function ensureNanoStylesheet() {
  const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).find(link =>
    (link.getAttribute('href') || '').includes('nano-redesign.css')
  );

  if (existing) {
    existing.dataset.velvetNano = 'true';
    return;
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = NANO_STYLESHEET_FILE;
  link.dataset.velvetNano = 'true';

  const luxury = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).find(node =>
    (node.getAttribute('href') || '').includes('luxury-redesign.css')
  );

  if (luxury?.parentNode) {
    luxury.insertAdjacentElement('afterend', link);
  } else {
    document.head.append(link);
  }
}
function ensureTopbarLinks() {
  const nav = document.querySelector('.topbar-links');
  if (!nav || nav.querySelector('[data-page-link="search"]')) return;

  const searchLink = document.createElement('a');
  searchLink.className = 'top-link';
  searchLink.dataset.pageLink = 'search';
  searchLink.href = 'search.html';
  searchLink.textContent = 'Search';

  const stationsLink = nav.querySelector('[data-page-link="stations"]');
  const playlistButton = nav.querySelector('[data-open-create-playlist]');

  if (stationsLink) {
    stationsLink.insertAdjacentElement('afterend', searchLink);
    return;
  }

  nav.insertBefore(searchLink, playlistButton || null);
}

function ensureFloatingPlayerShell() {
  const bar = document.getElementById('playerBar');
  if (!bar) return;

  if (bar.dataset.luxuryPlayer === 'true' && bar.querySelector('#playerShuffle') && bar.querySelector('.player-source-row')) {
    return;
  }

  bar.dataset.luxuryPlayer = 'true';
  bar.setAttribute('data-player-surface', '');
  bar.innerHTML = `
    <div class="player-meta">
      <div class="player-art"><img id="playerArt" data-player-artwork src="" alt=""></div>
      <div class="player-text">
        <span class="player-kicker">Now Playing</span>
        <strong id="playerTitle" class="player-title" data-player-track-title></strong>
        <span id="playerArtist" class="player-artist" data-player-track-artist></span>
      </div>
    </div>
    <div class="player-center">
      <div class="player-source-row">
        <span class="player-chip" data-player-track-album>Velvet Select</span>
        <span class="player-source">Source: YouTube <em>HQ / Adaptive</em></span>
      </div>
      <div class="player-controls">
        <button id="playerPrev" class="btn-icon" type="button" aria-label="Previous track">
          <svg viewBox="0 0 24 24"><path d="M11 19 2 12l9-7v14z" fill="currentColor" stroke="none"></path><path d="M22 5v14" stroke="currentColor" stroke-width="1.8"></path></svg>
        </button>
        <button id="playerToggle" class="btn btn-primary" type="button" data-player-command="toggle" aria-label="Start playback">Play</button>
        <button id="playerNext" class="btn-icon" type="button" aria-label="Next track">
          <svg viewBox="0 0 24 24"><path d="m13 5 9 7-9 7V5z" fill="currentColor" stroke="none"></path><path d="M2 5v14" stroke="currentColor" stroke-width="1.8"></path></svg>
        </button>
        <button id="playerShuffle" class="btn-icon" type="button" data-player-command="shuffle" aria-label="Enable shuffle">
          <svg viewBox="0 0 24 24"><path d="M16 3h5v5"></path><path d="M4 20l8-8"></path><path d="M12 12l4-4 5 5"></path><path d="M4 4l5 5"></path></svg>
        </button>
        <button id="playerRepeat" class="btn-icon" type="button" data-player-command="repeat" data-repeat-mode="off" aria-label="Repeat off">
          <svg viewBox="0 0 24 24"><path d="M17 1l4 4-4 4"></path><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><path d="M7 23l-4-4 4-4"></path><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
          <span class="player-repeat-badge" data-repeat-badge>Off</span>
        </button>
      </div>
      <div class="player-progress">
        <span id="playerTimeCurrent" class="player-time" data-player-progress-current>0:00</span>
        <div id="playerTrack" class="player-track"><div id="playerFill" class="player-fill" data-player-progress-fill></div></div>
        <span id="playerTimeDuration" class="player-time" data-player-progress-duration>0:00</span>
      </div>
    </div>
    <div class="player-right">
      <button id="playerLike" class="btn-icon" type="button" data-player-like-toggle aria-label="Like current track"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.2A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"></path></svg></button>
      <div class="vol-wrap">
        <span style="font-size:11px;color:var(--muted)">Volume</span>
        <input id="playerVolume" data-player-volume-input type="range" min="0" max="100" value="65" aria-label="Player volume">
        <small data-player-volume-value>65%</small>
      </div>
    </div>
  `;
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRouteFromLocation(urlLike = window.location) {
  const pathname = urlLike instanceof URL
    ? urlLike.pathname
    : (urlLike?.pathname || new URL(String(urlLike), window.location.href).pathname);
  const fileName = pathname.split('/').pop() || 'index.html';

  switch (fileName) {
    case '':
    case 'index.html':
      return 'home';
    case 'stations.html':
      return 'stations';
    case 'search.html':
      return 'search';
    case 'artists.html':
      return 'artists';
    case 'library.html':
      return 'library';
    default:
      return null;
  }
}

function isPlainLeftClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function syncLikeButtons() {
  document.querySelectorAll('[data-action="toggle-like"][data-video]').forEach(button => {
    button.classList.toggle('on', isLiked(button.dataset.video));
  });
}

function toggleLikedTrack(track) {
  if (!track?.videoId) return;

  toggleLike(track);
  refreshPlayer();
  window.dispatchEvent(new CustomEvent('velvet:library-changed'));
}

function renderTrackRows(tracks = []) {
  return tracks.map(track => `
    <button class="search-preview-row" type="button" data-preview-track data-video="${track.videoId}">
      <img src="${escapeHtml(track.thumb || '')}" alt="${escapeHtml(track.title || 'Track artwork')}">
      <span class="search-preview-copy">
        <strong>${escapeHtml(track.title || 'Unknown track')}</strong>
        <small>${escapeHtml(track.artist || 'Unknown artist')}</small>
      </span>
    </button>
  `).join('');
}

function renderArtistChips(artists = []) {
  return artists.map(profile => `
    <a class="search-preview-chip" href="artists.html#artist-${profile.slug}">
      <strong>${escapeHtml(profile.name || profile.slug)}</strong>
      <span>Artist</span>
    </a>
  `).join('');
}

function renderStationChips(stations = []) {
  return stations.map(entry => `
    <a class="search-preview-chip" href="stations.html#station-${entry.index}">
      <strong>${escapeHtml(entry.station.name)}</strong>
      <span>Station</span>
    </a>
  `).join('');
}

function buildSearchPreviewMarkup(results, { loading = false } = {}) {
  const preview = getSearchPreview(results, { trackLimit: 4, artistLimit: 3, stationLimit: 2, liveTrackLimit: 4 });
  const sections = [];

  if (preview.tracks.length) {
    sections.push(`
      <div class="search-preview-group">
        <div class="search-preview-label">From Velvet</div>
        <div class="search-preview-list">${renderTrackRows(preview.tracks)}</div>
      </div>
    `);
  }

  if (preview.liveTracks.length) {
    sections.push(`
      <div class="search-preview-group">
        <div class="search-preview-label">Live from YouTube</div>
        <div class="search-preview-list">${renderTrackRows(preview.liveTracks)}</div>
      </div>
    `);
  }

  if (preview.artists.length) {
    sections.push(`
      <div class="search-preview-group">
        <div class="search-preview-label">Artists</div>
        <div class="search-preview-chip-row">${renderArtistChips(preview.artists)}</div>
      </div>
    `);
  }

  if (preview.stations.length) {
    sections.push(`
      <div class="search-preview-group">
        <div class="search-preview-label">Stations</div>
        <div class="search-preview-chip-row">${renderStationChips(preview.stations)}</div>
      </div>
    `);
  }

  const statusMarkup = loading
    ? '<div class="search-preview-status">Pulling fresh results from YouTube while Velvet local matches stay in view.</div>'
    : (!sections.length && results.query
      ? '<div class="search-preview-empty">No quick matches yet. Try another title, artist, or mood.</div>'
      : '');

  return `
    <div class="search-preview-shell">
      <div class="search-preview-head">
        <span class="panel-kicker">Live Search</span>
        <button class="search-preview-link" type="button" data-search-submit>
          View all results for "${escapeHtml(results.query)}"
        </button>
      </div>
      ${sections.join('')}
      ${statusMarkup}
    </div>
  `;
}

function updateShellChrome(page) {
  const route = ROUTES[page];
  if (!route) return;

  document.body.className = route.bodyClass;
  document.title = route.title;

  const description = document.querySelector('meta[name="description"]');
  if (description) {
    description.setAttribute('content', route.description);
  }

  const brandNote = document.querySelector('.brand-note');
  if (brandNote) {
    brandNote.textContent = route.brandNote;
  }

  const sidebarKicker = document.querySelector('.sidebar-foot .panel-kicker');
  if (sidebarKicker) {
    sidebarKicker.textContent = route.sidebarKicker;
  }

  const sidebarCopy = document.querySelector('.sidebar-foot p');
  if (sidebarCopy) {
    sidebarCopy.textContent = route.sidebarCopy;
  }

  const topbarOverline = document.querySelector('.topbar-overline');
  if (topbarOverline) {
    topbarOverline.textContent = route.overline;
  }

  if (routeRuntime.searchInput) {
    routeRuntime.searchInput.placeholder = route.searchPlaceholder;

    if (document.activeElement !== routeRuntime.searchInput) {
      const query = new URLSearchParams(window.location.search).get('q') || '';
      routeRuntime.searchInput.value = query;
    }
  }
}

function updateActiveNav(page) {
  document.querySelectorAll('[data-page-link]').forEach(link => {
    link.classList.toggle('active', link.dataset.pageLink === page);
  });

  document.querySelectorAll('[data-nav-link]').forEach(link => {
    link.classList.toggle('active', link.dataset.navLink === page);
  });
}

function ensureRouteRoot(page) {
  if (routeRuntime.routeRoots.has(page)) {
    return routeRuntime.routeRoots.get(page);
  }

  const root = document.createElement('div');
  root.className = 'page-stack route-root';
  root.dataset.routeRoot = page;
  routeRuntime.routeRoots.set(page, root);
  return root;
}

function mountRouteRoot(page) {
  const root = ensureRouteRoot(page);

  if (routeRuntime.pageRoot.firstElementChild !== root) {
    routeRuntime.pageRoot.replaceChildren(root);
  }

  return root;
}

async function renderRoute(page, { scroll = true } = {}) {
  const route = ROUTES[page];
  if (!route) return;

  routeRuntime.activePage = page;
  updateShellChrome(page);
  updateActiveNav(page);

  const root = mountRouteRoot(page);
  await route.render(root);

  syncLikeButtons();
  refreshPlayer();

  if (scroll) {
    window.scrollTo(0, 0);
  }
}

export async function navigateTo(href, { replace = false, scroll = true } = {}) {
  const url = new URL(String(href), window.location.href);
  const page = getRouteFromLocation(url);
  const nextHref = url.toString();

  if (url.origin !== window.location.origin || !page) {
    window.location.href = nextHref;
    return false;
  }

  const current = window.location.href;
  if (current === nextHref) {
    try {
      await renderRoute(page, { scroll: false });
    } catch (error) {
      console.error('Velvet route render failed', error);
      window.location.href = nextHref;
    }
    return true;
  }

  try {
    if (replace) {
      window.history.replaceState({}, '', nextHref);
    } else {
      window.history.pushState({}, '', nextHref);
    }

    routeRuntime.closePreview();
    await renderRoute(page, { scroll });
  } catch (error) {
    console.error('Velvet navigation failed', error);
    window.location.href = nextHref;
    return false;
  }

  return true;
}

function initTopbarSearch() {
  const form = document.querySelector('.topbar-search');
  const input = form?.querySelector('input[name="q"]');
  if (!form || !input) return;

  routeRuntime.searchInput = input;

  const existingPanel = form.querySelector('.search-preview');
  const panel = existingPanel || document.createElement('div');
  if (!existingPanel) {
    panel.className = 'search-preview';
    form.append(panel);
  }

  let debounceTimer = null;
  let requestToken = 0;
  let previewResults = getLocalSearchSnapshot(input.value);

  function closePreview() {
    form.classList.remove('is-open');
    panel.classList.remove('is-open');
    panel.innerHTML = '';
  }

  routeRuntime.closePreview = closePreview;

  function showPreview(results, options = {}) {
    if (!results.query) {
      closePreview();
      return;
    }

    panel.innerHTML = buildSearchPreviewMarkup(results, options);
    form.classList.add('is-open');
    panel.classList.add('is-open');
  }

  async function updatePreview(rawQuery) {
    const query = normalizeQuery(rawQuery);
    const token = ++requestToken;

    previewResults = getLocalSearchSnapshot(query);
    if (!query) {
      closePreview();
      return;
    }

    showPreview(previewResults, { loading: true });

    const resolved = await getSearchResults(query, { liveLimit: 6 });
    if (token !== requestToken || normalizeQuery(input.value) !== query) return;

    previewResults = resolved;
    showPreview(previewResults);
  }

  function submitSearch(query) {
    const normalized = normalizeQuery(query);
    if (!normalized) {
      closePreview();
      return;
    }

    closePreview();
    navigateTo(`search.html?q=${encodeURIComponent(normalized)}`);
  }

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => updatePreview(input.value), 120);
  });

  input.addEventListener('focus', () => {
    if (normalizeQuery(input.value)) {
      updatePreview(input.value);
    }
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closePreview();
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    submitSearch(input.value);
  });

  panel.addEventListener('click', event => {
    const trackTrigger = event.target.closest('[data-preview-track]');
    if (trackTrigger) {
      const queue = previewResults.combinedTracks || [];
      const trackIndex = queue.findIndex(track => track.videoId === trackTrigger.dataset.video);
      if (trackIndex >= 0) {
        playFromQueue(queue, trackIndex);
      }
      closePreview();
      return;
    }

    const submitTrigger = event.target.closest('[data-search-submit]');
    if (!submitTrigger) return;

    submitSearch(previewResults.query || input.value);
  });

  document.addEventListener('click', event => {
    if (!form.contains(event.target)) {
      closePreview();
    }
  });
}

function initInternalRouting() {
  document.addEventListener('click', event => {
    if (!isPlainLeftClick(event)) return;

    const anchor = event.target.closest('a[href]');
    if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

    const href = anchor.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    const url = new URL(anchor.href, window.location.href);
    const page = getRouteFromLocation(url);
    if (url.origin !== window.location.origin || !page) return;

    event.preventDefault();
    navigateTo(url.href).catch(() => {
      window.location.href = url.href;
    });
  });

  window.addEventListener('popstate', () => {
    const page = getRouteFromLocation(window.location) || 'home';
    routeRuntime.closePreview();
    renderRoute(page, { scroll: false }).catch(() => {
      window.location.reload();
    });
  });

  window.addEventListener('velvet:navigate', event => {
    const href = event.detail?.href;
    if (!href) return;
    navigateTo(href).catch(() => {
      window.location.href = href;
    });
  });
}

function initSharedRuntime() {
  ensureLuxuryStylesheet();
  ensureNanoStylesheet();
  ensureTopbarLinks();
  ensureFloatingPlayerShell(); installQueue();
  initPlayer();
  initGlobalUi();
  initTopbarSearch();
  initInternalRouting();
  syncLikeButtons();

  window.addEventListener('velvet:toggle-like', event => {
    const track = event.detail?.track || resolveTrack(event.detail?.videoId);
    if (!track) return;

    toggleLikedTrack(track);
  });

  window.addEventListener('velvet:library-changed', () => {
    syncLikeButtons();
    refreshPlayer();
  });
}

export async function bootApp(initialPage = 'home') {
  if (!routeRuntime.initialized) {
    routeRuntime.pageRoot = document.getElementById('pageRoot');
    if (!routeRuntime.pageRoot) return;

    routeRuntime.pageRoot.innerHTML = '';
    initSharedRuntime();
    routeRuntime.initialized = true;
  }

  const page = getRouteFromLocation(window.location) || initialPage;
  await renderRoute(page, { scroll: false });
}

export const initSharedApp = bootApp;







function installQueue(){
  const open=document.createElement('button');
  open.id='queueToggle';
  open.textContent='☷';
  open.setAttribute('aria-label','Open queue');
  document.querySelector('#playerBar .player-controls').append(open);
  const dialog=document.createElement('dialog');
  dialog.id='midQueue';
  dialog.setAttribute('aria-label','Play queue');
  document.body.append(dialog);
  open.onclick=()=>{
    const close=document.createElement('button');
    close.textContent='Close queue ×';
    close.onclick=()=>dialog.close();
    dialog.replaceChildren(close);
    state.queue.forEach((track,index)=>{
      const item=document.createElement('button');
      item.textContent=(index===state.queueIndex?'▶  ':'')+track.title+' — '+track.artist;
      item.onclick=()=>{dialog.close(); playFromQueue([...state.queue],index)};
      dialog.append(item);
    });
    dialog.showModal();
  };
}
