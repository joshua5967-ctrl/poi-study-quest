// Minimal network-only PWA service worker (never caches stale daily lessons or UI updates)
self.addEventListener('install', () => { self.skipWaiting() })
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()) })
