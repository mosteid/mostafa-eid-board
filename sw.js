/* Service Worker — بوابة منصة الأستاذ مصطفى عيد (قشرة عامة + تطبيق مشفّر) */
const BASE = new URL(self.registration.scope).pathname;   // مثال: /mostafa-eid-board/
const SHELL = 'mostafa-shell-v2';
const APP = 'mostafa-app-v1';
const SHELL_FILES = [
  BASE, BASE + 'index.html', BASE + 'manifest.webmanifest',
  BASE + 'locked/meta.json', BASE + 'locked/bundle.bin',
  BASE + 'icons/icon-192.png', BASE + 'icons/icon-512.png',
  BASE + 'icons/maskable-192.png', BASE + 'icons/maskable-512.png',
  BASE + 'icons/apple-touch-icon.png'
];
const APP_PREFIX = BASE + 'app/';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(async (u) => {
      try { await c.add(new Request(u, { cache: 'reload' })); } catch (_) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL && k !== APP).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;      // يوتيوب وأي خدمة خارجية تفضل على الشبكة
  const p = url.pathname;

  // ملفات التطبيق تيجي من الكاش المفكوك بس — مفيش نسخة منها على السيرفر
  if (p === BASE + 'app' || p.startsWith(APP_PREFIX)) {
    e.respondWith((async () => {
      const key = (p === BASE + 'app' || p === APP_PREFIX) ? APP_PREFIX + 'index.html' : p;
      const c = await caches.open(APP);
      const hit = await c.match(key);
      if (hit) return hit;
      if (req.mode === 'navigate') return Response.redirect(new URL(BASE, location.origin).href, 302);
      return new Response('', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    })());
    return;
  }

  // صفحة الدخول: شبكة أولًا، ولو مفيش نت من الكاش
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      try {
        const res = await fetch(req);
        if (res && res.ok) c.put(BASE + 'index.html', res.clone());
        return res;
      } catch (_) {
        const hit = await c.match(BASE + 'index.html');
        if (hit) return hit;
        return new Response('غير متصل', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); } catch (_) { return new Response('', { status: 404 }); }
  })());
});
