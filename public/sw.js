// Caches the app's own static files and an offline page. Account pages and evidence are never cached.
const CACHE = "identra-v1", OFFLINE = "/offline.html";
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"])).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (r.mode === "navigate") return e.respondWith(fetch(r).catch(() => caches.match(OFFLINE)));
  if (u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/icons/"))
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })));
});
self.addEventListener("push", (e) => {
  const d = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(d.title || "IDENTRA", { body: d.body, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { href: d.href } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const href = new URL(e.notification.data?.href || "/notifications", location.origin);
  if (href.origin !== location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) => (w[0] ? w[0].focus().then((c) => c.navigate(href.href)) : self.clients.openWindow(href.href))));
});
