/* FinControl Pro service worker.
 * - Navegação: network-first, com fallback para a última página em cache (abre offline).
 * - Assets estáticos do Next (/_next/static, ícones): cache-first (são versionados por hash).
 * - Supabase e qualquer outra origem: nunca interceptados (dados sempre frescos).
 * Mude CACHE_VERSION para invalidar caches antigos. */
const CACHE_VERSION = 'v1';
const PAGES = `fincontrol-pages-${CACHE_VERSION}`;
const ASSETS = `fincontrol-assets-${CACHE_VERSION}`;
const PRECACHE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(PAGES).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches
            .keys()
            .then(keys => Promise.all(keys.filter(k => k !== PAGES && k !== ASSETS).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(response => {
                    // Não guarda o retorno do OAuth (?code=...) nem respostas de erro.
                    if (response.ok && !url.search) {
                        const copy = response.clone();
                        caches.open(PAGES).then(cache => cache.put('/', copy));
                    }
                    return response;
                })
                .catch(() => caches.match('/', { ignoreSearch: true }).then(r => r || Response.error()))
        );
        return;
    }

    if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
        event.respondWith(
            caches.match(request).then(
                cached =>
                    cached ||
                    fetch(request).then(response => {
                        if (response.ok) {
                            const copy = response.clone();
                            caches.open(ASSETS).then(cache => cache.put(request, copy));
                        }
                        return response;
                    })
            )
        );
    }
});
