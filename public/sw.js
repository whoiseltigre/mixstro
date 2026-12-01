/* Mixstro service worker: shows push notifications and opens the right page on tap.
   Registered as /sw.js?app=1 inside the iPhone and Android apps, where it also caches static
   files (scripts, fonts, images) so the app opens fast. It never stores pages: screens can hold
   someone's inbox, chats or band, and a phone can change hands. Offline, it shows a plain
   "you're offline" screen instead. The website never caches through it. */
const IN_APP = new URL(self.location.href).searchParams.get("app") === "1";
const CACHE = "mixstro-static-v2";
self.addEventListener("install", () => self.skipWaiting());
// Drop every older cache, including mixstro-app-v1, which kept copies of signed-in screens.
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Mixstro", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Mixstro";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: data.icon || "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/discover" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/discover", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});

// ---- iPhone app only: caching ----------------------------------------------------------------

/** Assets that never change once published (hashed file names) or rarely do. */
function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || /^\/(sounds|photos|site)\//.test(url.pathname) || /\.(?:png|jpg|jpeg|webp|svg|woff2?|ico)$/.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  if (!IN_APP) return;
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (isStatic(url)) {
    // Cache first: these files never change under the same name.
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode === "navigate") {
    // Always from the network, never from a saved copy. Offline: a generic screen with no data.
    event.respondWith(fetch(req).catch(() => offlinePage()));
  }
});

function offlinePage() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Mixstro</title>
<style>html,body{margin:0;height:100%;background:#0F0D0B;color:#F5F1EC;font:16px/1.45 -apple-system,system-ui,sans-serif}
main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box}
h1{font-size:22px;font-weight:600;margin:0 0 8px}p{margin:0 0 24px;opacity:.7}
button{background:#FFB245;color:#0F0D0B;border:0;border-radius:999px;padding:12px 24px;font:inherit;font-weight:600}</style></head>
<body><main><h1>You're offline</h1><p>Mixstro needs a connection. Check it and try again.</p><button onclick="location.reload()">Try again</button></main></body></html>`;
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

// Sign out and Delete account clear what this phone kept (src/lib/safety.ts).
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "mixstro:clear-cache") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});
