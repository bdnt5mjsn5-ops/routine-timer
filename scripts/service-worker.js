const scope = new URL(self.registration.scope);
const cachePrefix = 'routine-timer:' + scope.pathname + ':';
const releaseCache = cachePrefix + '__REVISION__';
const assets = __FILES__.map((file) => new URL(file, scope).href);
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
