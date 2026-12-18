// "Күн" service worker: файлдарды кэшке сақтап, офлайн ашуға мүмкіндік береді.
// Код өзгерсе, VERSION санын көбейт — сонда телефон жаңа нұсқаны жүктейді.
const VERSION = 'kun-v1';

// Алдын ала кэшке жүктелетін файлдар (жолдар осы файлға қатысты)
const FILES = [
  './', './index.html', './app.js', './data.js', './style.css', './manifest.json',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
  './logic/habits.js', './logic/planner.js', './logic/sport-data.js',
  './views/today.js', './views/timer.js', './views/signals.js', './views/generator.js',
  './views/habits.js', './views/sport.js', './views/month.js', './views/goals.js', './views/content.js',
  '../shared/base.css', '../shared/db.js', '../shared/ui.js', '../shared/lock.js', '../shared/pwa.js',
  '../shared/backup.js', '../shared/shell.js', '../shared/logic/dates.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Тек өз ескі кэштерімізді өшіреміз ("qor-" кэшіне тимейміз)
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kun-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Бет ашылғанда (Share Target параметрлерімен де) кэштегі index.html береміз
    e.respondWith(caches.match('./index.html', { ignoreSearch: true }).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  })));
});
