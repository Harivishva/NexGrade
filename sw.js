/**
 * NexGrade - Service worker: lets the installed app open without a connection.
 * Site files come from the network first, so a new deploy shows up straight away and
 * nothing here needs changing when a page does. The saved copy is used when the network
 * fails or is slow. Fonts, icons and Three.js have fixed URLs, so they come from the
 * saved copy first.
 */
'use strict';

const CACHE = 'nexgrade-1';
const SLOW_NETWORK_MS = 3000;

const SITE_FILES = [
  '/', '/sgpa', '/cgpa', '/goal',
  '/css/styles.css',
  '/js/calc.js', '/js/calculators.js', '/js/bg3d.js', '/js/main.js', '/js/app.js',
  '/assets/logo-nav.png', '/assets/webicon.png', '/assets/icon-192.png', '/manifest.webmanifest'
];

// These must match the <link> tags in the pages (checked by tests/app.test.js)
const FONT_STYLES = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,200..800&family=Monoton&display=swap';
const ICON_STYLES = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css';
const CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com'];

// '/sgpa', '/sgpa.html' and '/sgpa.html?ref=x' are the same page
function cacheKey(url) {
  return new URL(url, self.location.origin).pathname
    .replace(/\/index(\.html)?$/, '/')
    .replace(/\.html$/, '');
}

async function saveSiteFile(cache, key) {
  const isPage = !key.includes('.') && key !== '/';
  const response = await fetch(isPage ? `${key}.html` : key, { cache: 'reload' });
  if (!response.ok) throw new Error(`${key}: ${response.status}`);
  await cache.put(key, response);
}

// Saves a stylesheet and the font files it needs for English text
async function saveFonts(cache, url) {
  const response = await fetch(url);
  if (!response.ok) return;
  await cache.put(url, response.clone());
  const css = await response.text();
  const latinOnly = css.split('/* latin */').slice(1).map((part) => part.split('}')[0]);
  const fontUrls = (latinOnly.length ? latinOnly : [css])
    .map((part) => part.match(/url\(["']?([^"')]+\.woff2[^"')]*)/))
    .filter(Boolean)
    .map((match) => new URL(match[1], url).href);
  await Promise.all([...new Set(fontUrls)].map((fontUrl) => cache.add(fontUrl)));
}

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    await Promise.all(SITE_FILES.map((key) => saveSiteFile(cache, key)));
    // Without these the app still works, with plainer text
    await Promise.allSettled([FONT_STYLES, ICON_STYLES].map((url) => saveFonts(cache, url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function networkFirst(event) {
  const cache = await caches.open(CACHE);
  const key = cacheKey(event.request.url);

  const fromNetwork = fetch(event.request).then(function (response) {
    if (response.status === 200 && SITE_FILES.includes(key)) {
      event.waitUntil(cache.put(key, response.clone()));
    }
    return response;
  });

  const saved = await cache.match(key);
  if (!saved) {
    if (event.request.mode !== 'navigate') return fromNetwork;
    return fromNetwork.catch(() => cache.match('/'));
  }

  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_NETWORK_MS, saved));
  event.waitUntil(fromNetwork.catch(() => {}));
  return Promise.race([fromNetwork.catch(() => saved), slow]);
}

async function savedFirst(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request.url, { ignoreVary: true });
  if (saved) return saved;

  // Asking with CORS gives a readable response, which is safe to save
  const response = await fetch(event.request.url, { mode: 'cors', credentials: 'omit' });
  if (response.ok) event.waitUntil(cache.put(event.request.url, response.clone()));
  return response;
}

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin) event.respondWith(networkFirst(event));
  else if (CDN_HOSTS.includes(url.hostname)) event.respondWith(savedFirst(event));
});
