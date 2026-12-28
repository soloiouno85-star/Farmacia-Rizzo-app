const C = 'fr-shell-v28';
const SHELL = ['./', 'index.html', 'style.css?v=28', 'app.js?v=28', 'manifest.webmanifest', 'icons/logo.png', 'icons/logo-top.png', 'icons/icon-192.png?v=4', 'icons/icon-512.png?v=4', 'fonts/inter.woff2', 'fonts/manrope.woff2', 'vendor/supabase.js', 'vendor/chart.umd.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
