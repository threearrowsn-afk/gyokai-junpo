// 画面とデータは「まず通信、だめなら保存分」。no-cache=毎回サーバーに変更を確認し、古い画面を出さない。写真だけ保存分を優先する。
const V = 'v2', APP = 'app-' + V, IMG = 'img-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'analysis.js', 'store.js', 'chart.js', 'manifest.webmanifest', 'data/summary.json', 'data/fish.txt', 'data/photos.json', 'data/plan.json', 'data/status.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => { })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => ![APP, IMG].includes(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.searchParams.has('live')) return; // live=通信確認用。保存分で代用しない
  if (u.hostname === 'upload.wikimedia.org') {
    e.respondWith(caches.open(IMG).then(async c => { const h = await c.match(e.request); if (h) return h; const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }));
  } else if (u.origin === location.origin && !u.pathname.includes('/api/')) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(APP).then(c => c.put(e.request, k)); } return r; }).catch(async x => { const h = await caches.match(e.request, { ignoreSearch: true }); if (h) return h; throw x; }));
  }
});
