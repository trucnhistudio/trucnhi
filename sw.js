// Trúc Nhi Studio – service worker: mở app khi mất mạng, luôn ưu tiên bản mới khi có mạng.
const V = 'tn-v1';
const CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png'];
const SDK = ['app', 'auth', 'firestore'].map(n => 'https://www.gstatic.com/firebasejs/13.4.0/firebase-' + n + '.js');

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(CORE);
    await Promise.all(SDK.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function pageNetworkFirst(req) {
  const c = await caches.open(V);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(req.url, { cache: 'no-store', credentials: 'same-origin', signal: ctl.signal });
    clearTimeout(t);
    if (res.ok) await c.put('./', res.clone());
    return res;
  } catch (err) {
    return (await c.match('./')) || Response.error();
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') { const cl = res.clone(); caches.open(V).then(c => c.put(req, cl)); }
  return res;
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    if (u.pathname.startsWith('/__/')) return;               // trang đăng nhập của Firebase: không can thiệp
    if (r.mode === 'navigate' || u.pathname === '/' || u.pathname.endsWith('.html')) return e.respondWith(pageNetworkFirst(r));
    if (u.pathname.endsWith('/sw.js')) return;
    return e.respondWith(cacheFirst(r));
  }
  if (u.href.startsWith('https://www.gstatic.com/firebasejs/') || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return e.respondWith(cacheFirst(r));
});
