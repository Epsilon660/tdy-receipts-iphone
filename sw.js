/* TDY Receipts offline copy. Only this app's own caches are ever touched: other apps on the
   same github.io address keep theirs. */
const PREFIX = "tdy-receipts-";
const CACHE = PREFIX + "202612162019";
const FILES = ["./", "app.js", "apple-touch-icon.png", "core.js", "icon-192.png", "icon-512.png", "index.html", "lib/eng.traineddata", "lib/jszip.min.js", "lib/pdf-lib.min.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "lib/tesseract-core-lstm.wasm.js", "lib/tesseract-core-simd-lstm.wasm.js", "lib/tesseract.min.js", "lib/worker.min.js", "manifest.webmanifest", "match.js", "ocr.js", "pdfgen.js", "statement.js"];
const FRESH = /\/(|index\.html|[a-z]+\.js|manifest\.webmanifest)$/;   // app files: newest when online

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* If another app on this address wiped our cache, quietly put the files back while online. */
async function heal() {
  try {
    const c = await caches.open(CACHE);
    for (const f of FILES) if (!(await c.match(f))) { try { await c.add(new Request(f, { cache: "reload" })); } catch (err) { return; } }
  } catch (err) { /* offline */ }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL("./", self.registration.scope).pathname)) return;
  const nav = req.mode === "navigate";
  const key = nav ? "index.html" : url.pathname.slice(new URL("./", self.registration.scope).pathname.length) || "index.html";
  if (nav) e.waitUntil(heal());
  if (nav || FRESH.test(url.pathname)) {
    e.respondWith((async () => {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
        const r = await fetch(nav ? new URL("index.html", self.registration.scope).href : req.url, { cache: "no-store", signal: ctl.signal });
        clearTimeout(t);
        if (!r.ok) throw new Error(String(r.status));
        (await caches.open(CACHE)).put(key, r.clone());
        return r;
      } catch (err) {
        return (await caches.match(key, { ignoreSearch: true })) || (await caches.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.match(key, { ignoreSearch: true }).then(hit => hit || caches.match(req, { ignoreSearch: true })).then(hit => hit || fetch(req)));
});
