/* NonoPass — service worker : installable en « application » + mode hors-ligne.
   Stratégie : réseau d'abord, cache en secours → jamais de contenu périmé. */
const CACHE = "nonopass-v1";
const MAX_ENTRIES = 80;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API/externe : jamais en cache

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(async (c) => {
            await c.put(req, copy);
            const keys = await c.keys();
            if (keys.length > MAX_ENTRIES) await c.delete(keys[0]);
          });
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => hit || caches.match("/"))
      )
  );
});
