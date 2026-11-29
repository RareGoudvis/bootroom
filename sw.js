// Gegenereerd door vite.mobile.config.ts — niet met de hand aanpassen.
const VERSIE = "1.0.1-2e4876a0027d";
const BESTANDEN = ["./assets/index-DwTLY_SK.css","./assets/index-nMBTPUCY.js","./assets/ubuntu-latin-400-normal-CQJ26Fy6.woff2","./assets/ubuntu-latin-400-normal-ChuJk2Dr.woff","./assets/ubuntu-latin-500-normal-BMp9VhBY.woff","./assets/ubuntu-latin-500-normal-CnjGCQfM.woff2","./assets/ubuntu-latin-700-normal-DAmh8SsM.woff","./assets/ubuntu-latin-700-normal-DlYwEzNn.woff2","./icons/apple-touch-icon.png","./icons/bootroom.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-192.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest"];

/* global VERSIE, BESTANDEN */
/**
 * **The service worker** — Bootroom Mobile with no signal.
 *
 * A template: `vite.mobile.config.ts` writes `VERSIE` and `BESTANDEN` (every file in the build) in
 * front of this at build time and saves the lot as `dist-mobile/sw.js`. Plain JavaScript and not
 * TypeScript because it runs in a worker, whose globals (`self.skipWaiting`, `clients`) clash with
 * the DOM library the rest of `src/` is typed against, and because the build copies it as text.
 *
 * Three rules, and each is the answer to something a sideline does:
 *
 * - **Everything is precached at install.** The coach opens the link at home on wifi; at the pitch
 *   there may be nothing. Every chunk, font and icon is in the cache before the page says it is
 *   ready, including the lazy ones the first visit never asked for.
 * - **Files are cache-first.** They are content-hashed, so a cached `index-3f2a.js` is right
 *   forever, and the cache answers in a millisecond where the network might take ten seconds.
 * - **The page itself is network-first, with a short fuse.** `index.html` is what says which
 *   chunks are current, so online it comes from the network and a new release arrives on the next
 *   open. But a phone with one bar does not fail, it HANGS — so after three seconds the cached copy
 *   wins, and the coach is never left with a white screen at kick-off.
 *
 * The plan rides after the `#`, which a browser never puts in a request, so every link a coach opens
 * is the same request for the same page: `/bootroom/` (or `…/index.html`, or with a `?` from
 * a share sheet). Every navigation is answered with the cached `index.html` regardless of its URL,
 * and the page reads the plan out of `location.hash` itself — which is why a link opens offline.
 *
 * A new version does NOT take over on its own: it installs, waits, and the page shows "Nieuwe versie
 * — tik om te herladen". Swapping the code under a running match clock is the one moment it must
 * not happen by itself; the coach taps when it suits him, and the page posts `SKIP_WAITING`.
 */

const CACHE = `bootroom-mobiel-${VERSIE}`;
const VOORVOEGSEL = 'bootroom-mobiel-';
const PAGINA = new URL('./index.html', self.location.href).href;
const LONT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // `cache: 'reload'` past the HTTP cache: GitHub Pages hands out `max-age=600`, and a
      // ten-minute-old `index.html` precached as the new version would be the OLD version.
      .then((cache) =>
        cache.addAll(BESTANDEN.map((pad) => new Request(pad, { cache: 'reload' }))),
      ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((namen) =>
        Promise.all(
          namen
            .filter((naam) => naam.startsWith(VOORVOEGSEL) && naam !== CACHE)
            .map((naam) => caches.delete(naam)),
        ),
      )
      // The very first install takes the open page at once, so it works offline from the first
      // visit and not only from the second.
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const verzoek = event.request;

  if (verzoek.method !== 'GET') return;
  if (new URL(verzoek.url).origin !== self.location.origin) return;

  event.respondWith(verzoek.mode === 'navigate' ? pagina(verzoek) : bestand(verzoek));
});

/**
 * Network first, cache after three seconds or on any failure.
 *
 * The network copy is NOT written into the cache: the cached `index.html` must stay the one that
 * belongs to the cached chunks. A page from a newer release, cached by an older worker, would ask
 * offline for chunks that older worker never stored.
 */
async function pagina(verzoek) {
  const uitCache = () => caches.match(PAGINA).then((r) => r || Response.error());

  try {
    const net = fetch(verzoek).then((r) => (r.ok ? r : Promise.reject(new Error(r.status))));
    const lont = new Promise((_, nee) => setTimeout(() => nee(new Error('lont')), LONT_MS));

    return await Promise.race([net, lont]);
  } catch {
    return uitCache();
  }
}

/**
 * Cache first — and across ALL of this app's caches, not only our own. While a new worker waits,
 * the page may already be running the new release's `index.html` (it came from the network), and
 * its chunks are in the NEW worker's cache, not in ours.
 */
async function bestand(verzoek) {
  const gevonden = await caches.match(verzoek, { ignoreSearch: true });

  if (gevonden) return gevonden;

  const antwoord = await fetch(verzoek);

  if (antwoord.ok && antwoord.type === 'basic') {
    const kopie = antwoord.clone();

    void caches.open(CACHE).then((cache) => cache.put(verzoek, kopie));
  }

  return antwoord;
}
