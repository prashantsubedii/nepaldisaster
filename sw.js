/* nepaldisaster.com service worker: lets the site open with no signal.
   What it does:
   - keeps the pages, styles, scripts, fonts, logos and map outline on the device
   - pages and scripts are fetched from the network first (so a new deploy is never held back);
     the saved copy is used only when the network does not answer within 4 seconds, or at all
   - map pictures and the Leaflet files are saved as they are viewed
   What it never does:
   - it never keeps live figures. /api/*, the live-status files and the government sites go straight to
     the network, so an old reading can never be shown as a current one. Without signal the page
     says it cannot confirm the situation, and shows the last status this device confirmed, with its age. */
const VERSION = 'nd-v1';
const SHELL = VERSION + '-shell', RUN = VERSION + '-run', TILES = VERSION + '-tiles';
const PAGES = ['/', '/alerts', '/news', '/weather', '/highway-updates', '/relief', '/missing', '/rescue', '/history', '/stats', '/flood-details', '/prepare', '/safe',
  '/nepal-emergency-numbers', '/nepal-earthquake', '/nepal-flood-warning', '/nepal-landslide'];
const CORE = ['/assets/style.css', '/assets/app.js', '/assets/chart.js', '/assets/warn-normalize.js', '/assets/august.css', '/assets/august.js', '/assets/river-net.js', '/assets/relay.js', '/assets/travel.js', '/assets/prepare.css', '/assets/prepare.js', '/assets/logos/index.json',
  '/assets/geo/nepal-map.json', '/favicon/favicon.svg', '/favicon/site.webmanifest', '/assets/safe.js', '/assets/quakes.js'];
const LEAFLET = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
const NEVER = /^\/(api\/|assets\/live_data\.json|lite$)/;   // /lite is built from live figures
const TILE_HOST = /(^|\.)arcgisonline\.com$/;
const MAX_TILES = 300;

const key = u => { const p = new URL(u, self.location.origin).pathname.replace(/\.html$/, '').replace(/\/index$/, '/'); return p || '/'; };

async function put(cacheName, url, tryAlt) {
  const c = await caches.open(cacheName);
  for (const u of [url].concat(tryAlt || [])) {
    try { const r = await fetch(u, { cache: 'reload' }); if (r.ok && !r.redirected) { await c.put(url, r); return true; } } catch (_) { /* try next */ }
  }
  return false;
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await Promise.allSettled(PAGES.map(p => put(SHELL, p, [p === '/' ? '/index.html' : p + '.html'])));
    await Promise.allSettled(CORE.map(u => put(SHELL, u)));
    await Promise.allSettled(LEAFLET.map(async u => { const c = await caches.open(RUN); const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSION)) await caches.delete(k);
    await self.clients.claim();
  })());
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms)); }

async function networkFirst(req, cacheName, cacheKey) {
  const c = await caches.open(cacheName);
  try {
    const r = await Promise.race([fetch(req), timeout(4000)]);
    if (r && r.ok && !r.redirected) c.put(cacheKey || req, r.clone());
    return r;
  } catch (_) {
    const hit = await caches.match(cacheKey || req, { ignoreSearch: !cacheKey });
    if (hit) return hit;
    throw _;
  }
}

async function cacheFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') c.put(req, r.clone());
  return r;
}

async function tile(req) {
  const c = await caches.open(TILES);
  const hit = await c.match(req);
  const net = fetch(req).then(async r => {
    if (r.ok || r.type === 'opaque') {
      await c.put(req, r.clone());
      const ks = await c.keys();
      if (ks.length > MAX_TILES) for (const k of ks.slice(0, ks.length - MAX_TILES)) await c.delete(k);
    }
    return r;
  }).catch(() => hit || Response.error());
  return hit || net;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'unpkg.com') e.respondWith(cacheFirst(req, RUN));
    else if (TILE_HOST.test(url.hostname)) e.respondWith(tile(req));
    return;                                   // every other site: straight to the network, never kept
  }
  if (NEVER.test(url.pathname)) return;       // live figures: network only
  if (url.pathname === '/sw.js') return;
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, SHELL, key(req.url)).catch(async () => (await caches.open(SHELL).then(c => c.match('/'))) || Response.error()));
    return;
  }
  if (/^\/(assets\/fonts|favicon)\//.test(url.pathname)) { e.respondWith(cacheFirst(req, RUN)); return; }
  if (/\.(js|css|json|png|jpg|jpeg|webp|svg|ico|woff2?)$/.test(url.pathname)) e.respondWith(networkFirst(req, RUN));
});

/* ---- Alert notifications (web push) ----
   /api/notify sends an encrypted message only when an official DHM warning or danger level is crossed for a
   district or river station this browser follows (see get-alerts.html). The browser decrypts it and hands it
   here. Nothing is kept: the notification is shown and a tap opens the site. */
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (_) { m = {}; }
  const title = String(m.title || 'Nepal disaster warning').slice(0, 120);
  e.waitUntil(self.registration.showNotification(title, {
    body: String(m.body || '').slice(0, 500),
    tag: String(m.tag || 'nd-alert').slice(0, 64),
    renotify: true,
    requireInteraction: m.level === 2,
    icon: '/favicon/favicon-192.png',
    badge: '/favicon/favicon-96.png',
    lang: /[\u0900-\u097F]/.test(title) ? 'ne' : 'en',
    data: { url: typeof m.url === 'string' && m.url.charAt(0) === '/' && m.url.charAt(1) !== '/' ? m.url : '/alerts' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/alerts', self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) if (w.url === url && 'focus' in w) return w.focus();
    return self.clients.openWindow(url);
  })());
});

/* The browser renewed or dropped this subscription: re-send the topics under the new one, or forget it. */
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    const old = e.oldSubscription;
    if (!old) return;
    const st = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status', endpoint: old.endpoint }) }).then(r => r.json()).catch(() => null);
    const topics = (st && st.topics) || [];
    await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'remove', endpoint: old.endpoint }) }).catch(() => {});
    if (!topics.length) return;
    const cfg = await fetch('/api/subscribe').then(r => r.json()).catch(() => null);
    if (!cfg || !cfg.push) return;
    const b = cfg.push.publicKey.replace(/-/g, '+').replace(/_/g, '/');
    const key = Uint8Array.from(atob(b + '='.repeat((4 - b.length % 4) % 4)), c => c.charCodeAt(0));
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const lang = st.lang === 'ne' ? 'ne' : 'en';
    await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save', subscription: sub.toJSON(), topics, lang }) });
  })());
});
