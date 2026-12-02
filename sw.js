// Работа без интернета: файлы приложения лежат в кеше. Новая версия — поменять VER.
const VER = 'life-1.7';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'data/channels.js', 'data/zloyecolog.json',
  ...['app.css', 'menu.css', 'piper.js', 'voice.js', 'reader.js', 'app.js', 'player.js', 'menu.js'].map(f => 'core/' + f),
  ...['home', 'mudrost', 'kanaly', 'rezhim', 'pitanie', 'bluda', 'nedelya', 'golod', 'bio', 'utro', 'vecher', 'dvizhenie', 'nastroiki'].map(f => `modules/${f}.js`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))));
  self.clients.claim();
});
// сначала сеть (чтобы правки приходили сразу), без сети — из кеша; шрифты Google тоже кладём в кеш
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;   // запросы расширений браузера не трогаем
  // свои голоса (Hugging Face, jsdelivr) хранит core/piper.js — второй копией в кеш приложения не кладём
  if (/huggingface\.co|cdn\.jsdelivr\.net|github\.com|githubusercontent/.test(e.request.url)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VER).then(k => k.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
