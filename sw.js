// Keeps a copy of the game on the phone, so it opens at once and plays without a connection.
// Each visit also fetches the latest version in the background, for the next time it's opened.
const STORE = 'klondike', FILES = ['./', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const KEPT = FILES.map(file => new URL(file, location).href);

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(STORE).then(store => store.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { request } = e, { origin, pathname } = new URL(request.url);
  const address = (origin + pathname).replace(/\/index\.html$/, '/');           // whatever follows a ? or a # opens the same page
  if (request.method !== 'GET' || !KEPT.includes(address)) return;
  const latest = caches.open(STORE).then(async store => {
    const answer = await fetch(address, { cache: 'no-cache' });
    if (answer.ok) await store.put(address, answer.clone());
    return answer;
  });
  e.waitUntil(latest.catch(() => {}));
  e.respondWith(caches.match(address).then(kept => kept || latest));
});
