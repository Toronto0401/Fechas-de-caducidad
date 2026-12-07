self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "Alimentos con próxima caducidad";
  const options = {
    body: data.body || "Revisa tu despensa antes de que caduquen.",
    icon: "https://cdn-icons-png.flaticon.com/512/3081/3081840.png",
    badge: "https://cdn-icons-png.flaticon.com/512/3081/3081840.png",
    data: { url: "/" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data?.url || "/"));
});
