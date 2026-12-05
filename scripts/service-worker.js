const scope = self.registration.scope;
const cachePrefix = `tonnetz-release:${scope}:`;
const release = cachePrefix + version;
const entry = new URL("index.html", scope).href;
const assetRequests = assets.map(([path, integrity]) => new Request(new URL(path, scope), {
  cache: "reload",
  integrity,
}));
const assetUrls = new Set(assetRequests.map((request) => request.url));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(release);
    try {
      await cache.addAll(assetRequests);
    } catch (error) {
      await caches.delete(release);
      throw error;
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(cachePrefix) && name !== release)
      .map((name) => caches.delete(name)));
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isEntry = request.mode === "navigate" &&
    (url.origin + url.pathname === scope || url.origin + url.pathname === entry);
  const key = isEntry ? entry : url.href;
  if (assetUrls.has(key)) {
    event.respondWith((async () =>
      (await caches.match(key, { cacheName: release })) ?? fetch(request)
    )());
  }
});
