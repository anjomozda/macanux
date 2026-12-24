/*
 * Keeps one complete version of Macanux in the browser. The build replaces the two names
 * below. A new version is downloaded next to the old one and takes over after a reboot.
 */
const CACHE = 'macanux-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  // Names without a hash could still come from the HTTP cache, and with it from yesterday.
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  const clean = async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('macanux-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  };
  event.waitUntil(clean());
});

self.addEventListener('message', (event) => {
  if (event.data === 'install') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const answer = async () => {
    const cache = await caches.open(CACHE);
    const page = request.mode === 'navigate' && isStartPage(request.url);
    // There is one copy of every file, whatever headers it was asked for with.
    const options = { ignoreSearch: page, ignoreVary: true };
    return (await cache.match(page ? './' : request, options)) ?? fetch(request);
  };
  event.respondWith(answer());
});

const isStartPage = (url) => {
  const { pathname } = new URL(url);
  const { pathname: home } = new URL('./', self.location.href);
  return pathname === home || pathname === `${home}index.html`;
};
