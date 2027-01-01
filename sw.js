/* Arcade service worker — precaches the whole app so it runs with no network.

   ┌─────────────────────────────────────────────────────────────────────────┐
   │ BUMP CACHE_VERSION WHENEVER ANY PRECACHED FILE CHANGES.                  │
   │ Nothing does this automatically. Forget, and returning players keep      │
   │ getting the old build from cache indefinitely, because the fetch handler │
   │ is cache-first and never revalidates.                                    │
   └─────────────────────────────────────────────────────────────────────────┘

   Cache-first is the right strategy here despite that footgun: every asset is
   static, versioned by hand, and the whole point is offline play. Stale-while-
   revalidate would spare the version bump but would also serve one stale run
   after every update, which is worse for a game than a manual discipline. */
const CACHE_VERSION = 'arcade-v76';

/* Relative URLs, resolved against this file's location — so the app still
   works when served from a subpath (a GitHub Pages project site, say) rather
   than a domain root. */
const PRECACHE = [
  './',
  './index.html',
  './classics.html',
  './manifest.webmanifest',

  './shared/theme.css',
  './shared/cabinet.css',
  './shared/fit.js',
  './shared/fx.js',
  './shared/backdrop.js',
  './shared/machines.js',
  './shared/menu.js',
  './shared/prefs.js',
  './shared/tap.js',
  './shared/audio.js',
  './shared/pwa.js',
  './shared/scores.js',
  './shared/version.js',
  './shared/glow.js',
  './shared/resume.js',
  './shared/levels.js',
  './shared/unlocks.js',

  './shared/fonts/chivo-mono-latin.woff2',
  './shared/fonts/archivo-black-latin.woff2',

  './shared/icons/icon-192.png',
  './shared/icons/icon-512.png',
  './shared/icons/icon-maskable-512.png',
  './shared/icons/apple-touch-icon.png',
  './shared/icons/favicon-32.png',

  './games/flak-battery/flak-battery.html',
  './games/flak-battery/engine.js',
  './games/hull-breach/hull-breach.html',
  './games/hull-breach/engine.js',
  './games/feedline/feedline.html',
  './games/feedline/engine.js',
  './games/choke-point/choke-point.html',
  './games/choke-point/engine.js',
  './games/choke-point/art.js',
  './games/flak-battery/art.js',
  './games/airburst/airburst.html',
  './games/airburst/engine.js',
  './games/shield-wall/shield-wall.html',
  './games/shield-wall/engine.js',
  './games/bulkhead/bulkhead.html',
  './games/bulkhead/engine.js',

  // the scene on each cabinet card
  ...['flak-battery', 'choke-point', 'feedline', 'hull-breach', 'airburst', 'shield-wall', 'bulkhead']
    .map(id => `./shared/cards/${id}.webp`),

  './wiki/index.html',
  './wiki/entries.js',
  // one picture per machine, and the guns again with two and three barrels
  ...[
    'std', 'carrier', 'armored', 'volatile', 'shielded', 'regen', 'splitter', 'hardened', 'head',
    'standard', 'standard-2', 'standard-3', 'auto', 'auto-2', 'auto-3', 'rail', 'rail-2', 'rail-3',
    'mortar', 'mortar-2', 'mortar-3', 'ion', 'ion-2', 'ion-3',
    'surge', 'spark', 'swarm', 'load', 'shell', 'patch', 'phase', 'tank', 'brick', 'jam', 'dash', 'siege',
    'node', 'breaker', 'coil', 'sever', 'mothership', 'lander', 'town',
  ].map(id => `./wiki/img/${id}.webp`),
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // `cache: 'reload'` matters more than it looks. A plain addAll goes through
    // the browser's HTTP cache, so a stale copy sitting there would be faithfully
    // precached and then served forever — bumping CACHE_VERSION would re-cache
    // the OLD build. Forcing a network fetch is what makes a version bump mean
    // anything.
    //
    // addAll is atomic: if any file 404s the install fails outright, which is
    // what we want. A half-populated cache is worse than no service worker.
    await cache.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })));
    // take over without waiting for every existing tab to close, so an update
    // lands on the next reload rather than whenever the user closes the app
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names.filter(n => n.startsWith('arcade-') && n !== CACHE_VERSION).map(n => caches.delete(n))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;

  // Only GETs, and only our own origin. Anything else falls through to the
  // network untouched — though the app makes no cross-origin requests at all.
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const res = await fetch(req);
      // Cache anything same-origin we did not precache (a game added later,
      // an icon size we forgot) so the second visit works offline too.
      if (res.ok && res.type === 'basic') {
        const cache = await caches.open(CACHE_VERSION);
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      // Offline and not cached. For a page navigation, the cabinet is a more
      // useful answer than a browser error page.
      if (req.mode === 'navigate') {
        const fallback = await caches.match('./index.html');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
