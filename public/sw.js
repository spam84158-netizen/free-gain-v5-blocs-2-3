/* Free Gain — Service Worker v44 : aucune mise en cache de pages (jamais d'ancienne version), notifications. */
const VERSION = "fg-v112-2026-12-22";

self.addEventListener("install", () => { self.skipWaiting(); });

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });

// Les pages viennent toujours du réseau. Hors ligne : petit message au lieu d'une page cassée.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.mode === "navigate") {
    e.respondWith(
      fetch(r).catch(() => new Response(
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Christmas Free Gain</title><body style="margin:0;background:#141416;color:#fff;display:grid;place-items:center;min-height:100vh;font-family:sans-serif;text-align:center;padding:20px"><div><h2>Connexion requise</h2><p style="color:#888">Vérifiez votre connexion internet puis réactualisez l\'application.</p></div></body>',
        { headers: { "Content-Type": "text/html; charset=utf-8" } }
      ))
    );
  }
});

// Toucher une notification ouvre (ou ramène) l'application.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ("focus" in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); } }
      return self.clients.openWindow(url);
    })
  );
});

// Notifications push reçues même appli fermée : bannière en haut de l'écran, son et vibration, elle reste jusqu'au toucher.
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "Christmas Free Gain", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Christmas Free Gain", {
    body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/" },
    tag: d.tag, renotify: !!d.tag, requireInteraction: true, vibrate: [200, 100, 200, 100, 200], silent: false, timestamp: Date.now(),
  }));
});

// Si le navigateur renouvelle l'abonnement, on le réenregistre côté serveur à la prochaine ouverture.
self.addEventListener("pushsubscriptionchange", () => {
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => list.forEach((c) => c.postMessage("fg-push-resubscribe")));
});
