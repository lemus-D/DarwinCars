// Service worker: keeps a copy of the game on the device so it opens without a connection.
// vite.config.js fills in VERSION and FILES at build time and writes this to dist/sw.js.
//
// The page itself comes from the network when there is one, so players get new versions straight away (host and guests
// must match). Offline, or after WAIT ms on a bad connection, the saved page is used. Its files are saved together with it.
// A new version is saved alongside the old one and takes over once every open tab of the game is closed.
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];
const PREFIX = 'darwincars-'; // other sites on the same github.io address share this cache storage
const CACHE = PREFIX + VERSION;
const WAIT = 3000;

const url = (file) => new URL(file, self.registration.scope).href;
const PAGE = url('index.html');
const saved = new Set(FILES.map(url));

self.addEventListener('install', (e) => {
  // names under assets/ change with their contents; everything else must skip the browser's own cache
  const requests = FILES.map((f) => new Request(url(f), { cache: f.startsWith('assets/') ? 'default' : 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(requests)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

const fromCache = async (href) => (await caches.open(CACHE)).match(href, { ignoreVary: true });

async function page(request) {
  const network = fetch(request);
  const late = new Promise((resolve) => setTimeout(resolve, WAIT));
  const res = await Promise.race([network, late]).catch(() => null);
  if (res?.ok) return res;
  return (await fromCache(PAGE)) || network;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const u = new URL(request.url);
  u.search = ''; u.hash = ''; // ?join=CODE and the like open the same page
  if (request.mode === 'navigate') {
    if (u.href === PAGE || u.href === self.registration.scope) e.respondWith(page(request));
  } else if (saved.has(u.href)) {
    e.respondWith(fromCache(u.href).then((hit) => hit || fetch(request)));
  }
});
