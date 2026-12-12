const CACHE = "despensa-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(["/", "/manifest.json"]))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache para poder abrir la app instalada sin conexión y para que
// Chrome ofrezca instalarla: solo GET del mismo origen y nunca /api.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      try {
        const res = await fetch(event.request);
        if (res && res.ok) cache.put(event.request, res.clone());
        return res;
      } catch (err) {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          const home = await cache.match("/");
          if (home) return home;
        }
        throw err;
      }
    })
  );
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "Alimentos con próxima caducidad";
  const options = {
    body: data.body || "Revisa tu despensa antes de que caduquen.",
    icon: "https://oqsynndcozkhakdfqvhu.supabase.co/storage/v1/object/public/pwa-icons/icon-192.png",
    badge: "https://oqsynndcozkhakdfqvhu.supabase.co/storage/v1/object/public/pwa-icons/icon-192.png",
    data: { url: "/" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data?.url || "/"));
});
