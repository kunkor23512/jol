// "Қор" service worker: файлдарды кэшке сақтап, офлайн ашуға мүмкіндік береді.
// Код өзгерсе, VERSION санын көбейт — сонда телефон жаңа нұсқаны жүктейді.
const VERSION = 'qor-v1';

// Алдын ала кэшке жүктелетін файлдар (жолдар осы файлға қатысты)
const FILES = [
  './', './index.html', './app.js', './data.js', './style.css', './manifest.json',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
  './logic/envelopes.js', './logic/links.js',
  './views/money.js', './views/ideas.js', './views/links.js',
  '../shared/base.css', '../shared/db.js', '../shared/ui.js', '../shared/lock.js', '../shared/pwa.js',
  '../shared/backup.js', '../shared/shell.js', '../shared/logic/dates.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Тек өз ескі кэштерімізді өшіреміз ("kun-" кэшіне тимейміз)
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('qor-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Share Target ?url=...&text=... параметрлерімен ашылса да кэштегі index.html береміз
    e.respondWith(caches.match('./index.html', { ignoreSearch: true }).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  })));
});
