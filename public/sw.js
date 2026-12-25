// Minimaler Service Worker, damit die App installierbar ist und beim Teilen auftaucht
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
