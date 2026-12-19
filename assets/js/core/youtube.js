import { normalizeText, sanitizeTrack, safeVideoId } from './sanitize.js';

const API_ENDPOINT = '/api/youtube-search';

function ytThumb(videoId = '') {
  const safeId = safeVideoId(videoId);
  return safeId ? `https://i.ytimg.com/vi/${safeId}/hqdefault.jpg` : '';
}

function looksPlayable(videoId = '') {
  return typeof videoId === 'string' && safeVideoId(videoId).length >= 6;
}

export { ytThumb };

export async function fetchSongs(query, max = 12) {
  const normalizedQuery = normalizeText(query, { maxLength: 120 });
  if (!normalizedQuery) return [];

  if (window.location.protocol === 'file:') {
    return [];
  }

  const safeMax = Math.max(1, Math.min(25, Number(max) || 12));
  const url = `${API_ENDPOINT}?q=${encodeURIComponent(normalizedQuery)}&max=${safeMax}`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error('YouTube request failed');
  }

  const data = await response.json();
  return (Array.isArray(data.items) ? data.items : [])
    .map(item => sanitizeTrack({
      title: item.title,
      artist: item.artist,
      videoId: item.videoId,
      thumb: item.thumb || ytThumb(item.videoId)
    }))
    .filter(item =>
      looksPlayable(item.videoId) &&
      item.title &&
      !item.title.toLowerCase().includes('deleted video') &&
      !item.title.toLowerCase().includes('private video')
    );
}




