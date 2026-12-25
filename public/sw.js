// Minimal service worker. It exists so browsers offer "Install app".
// It deliberately caches nothing, so people always get the newest version of the site.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
