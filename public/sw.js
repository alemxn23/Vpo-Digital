/*
 * Service worker de VPO Digital.
 *
 * Solo guarda la "cáscara" de la app (HTML, JS, CSS, íconos y fuentes) para que
 * abra rápido y aunque el Wi-Fi del hospital falle. NUNCA guarda respuestas de
 * Supabase, Stripe, Google ni de ninguna API: los datos del paciente no pasan
 * por aquí. Todo lo que no sea del propio sitio o de Google Fonts se deja pasar
 * sin tocar.
 */
// La versión viene en la URL del registro (/sw.js?v=<commit>): cada despliegue
// instala un service worker nuevo que borra la copia vieja de la app.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'v1';
const SHELL_CACHE = `vpo-shell-${VERSION}`;
const ASSET_CACHE = `vpo-assets-${VERSION}`;
const FONT_CACHE = `vpo-fonts-${VERSION}`;
const KEEP = [SHELL_CACHE, ASSET_CACHE, FONT_CACHE];

const SHELL_KEY = '/';
const SHELL_FILES = [
  '/manifest.webmanifest',
  '/logo.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];
// Si la red tarda más que esto al abrir la app, se muestra la copia guardada.
const NAV_TIMEOUT_MS = 2500;
const MAX_ASSETS = 80;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL_FILES).catch(() => undefined);
    // Guarda la página y los archivos que carga de entrada (JS/CSS con hash).
    try {
      const res = await fetch('/', { cache: 'no-store' });
      if (res.ok) {
        const html = await res.clone().text();
        await shell.put(SHELL_KEY, res);
        const assets = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (m) => m[1]);
        if (assets.length) {
          const assetCache = await caches.open(ASSET_CACHE);
          await assetCache.addAll(assets).catch(() => undefined);
        }
      }
    } catch (_) { /* sin red al instalar: se llenará en la siguiente visita */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('vpo-') && !KEEP.includes(n)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

const isCacheable = (res) => res && res.ok && (res.type === 'basic' || res.type === 'cors');

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

// Abrir la app: primero la red (para tener siempre la versión nueva); si la red
// no responde a tiempo o no hay, la copia guardada.
async function handleNavigation(event) {
  const cache = await caches.open(SHELL_CACHE);
  const network = fetch(event.request).then((res) => {
    if (isCacheable(res) && (res.headers.get('content-type') || '').includes('text/html')) {
      cache.put(SHELL_KEY, res.clone());
    }
    return res;
  });
  event.waitUntil(network.then(() => undefined, () => undefined));

  const cached = await cache.match(SHELL_KEY);
  if (!cached) return network;

  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT_MS));
  try {
    const winner = await Promise.race([network, timeout]);
    return winner || cached;
  } catch (_) {
    return cached;
  }
}

// Archivos con hash en el nombre: nunca cambian, así que basta la copia guardada.
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (isCacheable(res)) {
    await cache.put(request, res.clone());
    if (cacheName === ASSET_CACHE) trimCache(ASSET_CACHE, MAX_ASSETS);
  }
  return res;
}

// Íconos, logo y hoja de estilos de fuentes: la copia guardada al instante y se
// actualiza en segundo plano.
async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  const network = fetch(event.request).then((res) => {
    if (isCacheable(res)) cache.put(event.request, res.clone());
    return res;
  });
  if (cached) {
    event.waitUntil(network.then(() => undefined, () => undefined));
    return cached;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    // Rutas de la app (sin extensión). Archivos como /googlec...html van directo a la red.
    if (request.mode === 'navigate' && !/\.[a-z0-9]+$/i.test(url.pathname)) {
      event.respondWith(handleNavigation(event));
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(cacheFirst(request, ASSET_CACHE));
      return;
    }
    if (url.pathname.startsWith('/icons/') || url.pathname === '/logo.png' || url.pathname === '/manifest.webmanifest') {
      event.respondWith(staleWhileRevalidate(event, SHELL_CACHE));
      return;
    }
    return; // cualquier otra cosa del sitio: red normal
  }

  if (url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, FONT_CACHE));
    return;
  }
  if (url.origin === 'https://fonts.googleapis.com') {
    event.respondWith(staleWhileRevalidate(event, FONT_CACHE));
    return;
  }
  // Supabase, Stripe, Google, APIs de medicamentos, etc.: no se tocan.
});
