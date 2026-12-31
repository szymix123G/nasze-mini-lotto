// Minimalny service worker: pozwala zainstalować aplikację na telefonie.
// Niczego nie zapisuje w pamięci podręcznej, więc wyniki i dane są zawsze aktualne.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { e.respondWith(fetch(e.request)); });
