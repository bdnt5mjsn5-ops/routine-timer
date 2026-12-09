const scope = new URL(self.registration.scope);
const cachePrefix = 'routine-timer:' + scope.pathname + ':';
const releaseCache = cachePrefix + '0d9644c8712bf5f9';
const assets = ["./app/audio.js","./app/components.js","./app/engine.js","./app/feedback.js","./app/interactions.js","./app/main.js","./app/model.js","./app/sheets.js","./app/storage.js","./app/views.js","./audio/prepare.mp3","./audio/sounds/bell.mp3","./audio/sounds/chime.mp3","./audio/sounds/digital.mp3","./audio/sounds/pulse.mp3","./audio/sounds/zen.mp3","./audio/voices/female-calm/complete.mp3","./audio/voices/female-calm/cue.mp3","./audio/voices/female-calm/next-cue.mp3","./audio/voices/female-calm/next.mp3","./audio/voices/female-calm/preview.mp3","./audio/voices/female-calm/ready-cue.mp3","./audio/voices/female-calm/ready.mp3","./audio/voices/female-calm/transition-cue.mp3","./audio/voices/female-calm/transition.mp3","./audio/voices/female-clear/complete.mp3","./audio/voices/female-clear/cue.mp3","./audio/voices/female-clear/next-cue.mp3","./audio/voices/female-clear/next.mp3","./audio/voices/female-clear/preview.mp3","./audio/voices/female-clear/ready-cue.mp3","./audio/voices/female-clear/ready.mp3","./audio/voices/female-clear/transition-cue.mp3","./audio/voices/female-clear/transition.mp3","./audio/voices/male-calm/complete.mp3","./audio/voices/male-calm/cue.mp3","./audio/voices/male-calm/next-cue.mp3","./audio/voices/male-calm/next.mp3","./audio/voices/male-calm/preview.mp3","./audio/voices/male-calm/ready-cue.mp3","./audio/voices/male-calm/ready.mp3","./audio/voices/male-calm/transition-cue.mp3","./audio/voices/male-calm/transition.mp3","./audio/voices/male-clear/complete.mp3","./audio/voices/male-clear/cue.mp3","./audio/voices/male-clear/next-cue.mp3","./audio/voices/male-clear/next.mp3","./audio/voices/male-clear/preview.mp3","./audio/voices/male-clear/ready-cue.mp3","./audio/voices/male-clear/ready.mp3","./audio/voices/male-clear/transition-cue.mp3","./audio/voices/male-clear/transition.mp3","./fonts/OFL-1.1.txt","./fonts/plus-jakarta-sans-cyrillic-ext.woff2","./fonts/plus-jakarta-sans-latin-ext.woff2","./fonts/plus-jakarta-sans-latin.woff2","./fonts/plus-jakarta-sans-vietnamese.woff2","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest","./styles.css"].map((file) => new URL(file, scope).href);
const exactAssets = new Set(assets);
const documentURL = new URL('./index.html', scope).href;

// Install the entire release before activation. An existing worker stays in
// control until its clients close, so a live countdown keeps its loaded release.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(releaseCache).then((cache) =>
    cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== releaseCache)
      .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

// Media clients can request a few bytes to probe a clip. Keep full files in
// the cache and fulfill single byte-range requests locally, including when offline.
async function cachedAudioRange(request, response) {
  const header = request.headers.get('range');
  if (!header) return response;
  const range = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!range || (!range[1] && !range[2])) return response;
  const [, first, last] = range;
  const bytes = await response.arrayBuffer();
  const size = bytes.byteLength;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  const headers = new Headers({
    'Content-Type': response.headers.get('content-type') ?? 'audio/mpeg',
    'Accept-Ranges': 'bytes',
  });
  if (start > end || start >= size) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const navigation = event.request.mode === 'navigate' && url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === new URL(documentURL).pathname);
  if (!navigation && !exactAssets.has(url.href)) return;
  const key = navigation ? documentURL : url.href;
  event.respondWith(caches.open(releaseCache).then(async (cache) => {
    const cached = await cache.match(key);
    if (!cached) return fetch(navigation ? key : event.request);
    return url.pathname.endsWith('.mp3') ? cachedAudioRange(event.request, cached) : cached;
  }));
});
