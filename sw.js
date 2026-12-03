const scope = new URL(self.registration.scope);
const cachePrefix = 'routine-timer:' + scope.pathname + ':';
const releaseCache = cachePrefix + 'a626b12dcb878473';
const assets = ["./app/components.js","./app/engine.js","./app/feedback.js","./app/interactions.js","./app/main.js","./app/model.js","./app/sheets.js","./app/storage.js","./app/views.js","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest","./styles.css"].map((file) => new URL(file, scope).href);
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const navigation = event.request.mode === 'navigate' && url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === new URL(documentURL).pathname);
  if (!navigation && !exactAssets.has(url.href)) return;
  const key = navigation ? documentURL : url.href;
  event.respondWith(caches.open(releaseCache).then(async (cache) => (await cache.match(key)) ?? fetch(key)));
});
