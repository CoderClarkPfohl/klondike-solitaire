// Keeps a copy of the game on the phone, so it opens at once and plays without a connection.
// Each visit also fetches the latest version in the background, for the next time it's opened.
const STORE = 'klondike', FILES = ['./', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(STORE).then(store => store.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const wanted = request.mode === 'navigate' ? new URL('./', location).href : url.origin + url.pathname;
  const latest = caches.open(STORE).then(async store => {
    const answer = await fetch(wanted, { cache: 'no-cache' });
    if (answer.ok) await store.put(wanted, answer.clone());
    return answer;
  });
  e.waitUntil(latest.catch(() => {}));
  e.respondWith(caches.match(wanted).then(kept => kept || latest));
});
