/* Free Gain — Service Worker (nécessaire pour que Chrome propose l'installation).
   Il ne met rien en cache de sensible : le réseau passe toujours en premier. */
const VERSION = "fg-v10";
const OFFLINE = new Response(
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Free Gain</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#141416;color:#fff;font-family:system-ui;text-align:center;padding:24px">' +
  '<div><h1 style="font-size:20px">Pas de connexion</h1><p style="opacity:.7">Vérifie ton réseau puis rouvre Free Gain.</p></div>',
  { headers: { "Content-Type": "text/html; charset=utf-8" } }
);

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || r.mode !== "navigate") return; // le reste passe tel quel
  e.respondWith(fetch(r).catch(() => OFFLINE.clone()));
});
