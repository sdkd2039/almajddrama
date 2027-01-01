// sw.js - Service Worker
// v2: الصفحة والبيانات تُجلب من الشبكة أولاً (حتى تظهر التحديثات فوراً)،
// والنسخة المحفوظة تُستخدم فقط عند انقطاع الإنترنت.

const CACHE_NAME = 'almajd-drama-v5';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon-180.png',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// Install: تجهيز نسخة احتياطية للعمل دون إنترنت
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => {})
  );
  self.skipWaiting();
});

// Activate: حذف الكاش القديم (v1) اللي كان يعرض نسخة قديمة من الموقع
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.map((n) => (n.startsWith('almajd-drama') && n !== CACHE_NAME ? caches.delete(n) : null))))
      .then(() => self.clients.claim())
  );
});

const MAX_ENTRIES = 150;
// حد أقصى لحجم الكاش حتى لا يكبر ويثقل المتصفح مع الوقت
function trimCache(cache) {
  return cache.keys().then((keys) => {
    if (keys.length <= MAX_ENTRIES) return;
    return Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map((k) => cache.delete(k)));
  });
}

function isStaticAsset(request) {
  return ['image', 'font', 'style'].includes(request.destination);
}

// الشبكة أولاً، ثم الكاش عند انقطاع الإنترنت
function networkFirst(request) {
  return fetch(request, { cache: 'no-cache' })
    .then((response) => {
      if (response && response.ok && response.type !== 'opaque') {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
      }
      return response;
    })
    .catch(() =>
      caches.match(request).then((cached) => cached || (request.mode === 'navigate' ? caches.match('./') : undefined))
        .then((res) => res || Response.error())
    );
}

// للصور والخطوط: عرض المحفوظ فوراً وتحديثه في الخلفية
function staleWhileRevalidate(event) {
  const request = event.request;
  return caches.open(CACHE_NAME).then((cache) =>
    cache.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone()).then(() => trimCache(cache)).catch(() => {});
          return response;
        })
        .catch(() => cached);
      if (cached) {
        event.waitUntil(network.catch(() => {}));
        return cached;
      }
      return network;
    })
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // نماذج الذكاء الاصطناعي ومكتبتها كبيرة ولها كاش خاص بها، فلا نخزنها هنا
  if (/(^|\.)huggingface\.co$|(^|\.)hf\.co$/.test(url.hostname) || url.pathname.includes('@huggingface/transformers')) return;

  // البيانات المباشرة (قوقل شيت والجدول اليومي) ما تتخزن
  if (request.cache === 'no-store') return;

  // الصوت والفيديو يمران مباشرة (لا كاش) حتى لا يثقل المتصفح
  if (request.destination === 'audio' || request.destination === 'video' || request.headers.has('range')) return;

  if (isStaticAsset(request)) {
    event.respondWith(staleWhileRevalidate(event));
    return;
  }

  // الصفحات والسكربتات والبيانات: الشبكة أولاً
  event.respondWith(networkFirst(request));
});
