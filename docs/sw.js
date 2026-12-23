// Offline: najprv sieť (max. 4 s), inak posledná uložená verzia. Netreba dvíhať číslo verzie pri každej zmene.
const SKRINKA = "kalendar", ZAKLAD = ["./", "styl.css", "app.js", "liturgia.js", "manifest.webmanifest", "data/gk.json", "data/rk.json", "data/rk-juh.json", "data/svati.json",
  ...["alegreya-sans-latin-400", "alegreya-sans-latin-ext-400", "alegreya-sans-latin-700", "alegreya-sans-latin-ext-700", "cormorant-garamond-latin-700", "cormorant-garamond-latin-ext-700"].map(p => `pisma/${p}-normal.woff2`)];
self.addEventListener("install", e => e.waitUntil(caches.open(SKRINKA).then(c => c.addAll(ZAKLAD)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(SKRINKA), stare = await c.match(e.request, { ignoreSearch: true });
    const zoSiete = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!stare) return zoSiete;
    zoSiete.catch(() => {});
    // Vypršané prihlásenie (Cloudflare Access): stránka sa presmeruje na prihlásenie, nie na starú kópiu.
    const dobra = r => r.ok || r.type === "opaqueredirect";
    return Promise.race([zoSiete.then(r => (dobra(r) ? r : stare)).catch(() => stare), new Promise(r => setTimeout(r, 4000, stare))]);
  })());
});
