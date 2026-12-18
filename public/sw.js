const BUILD = "dev"; // nst:build
const REVS = {}; // nst:revs

const CACHE = "nst-files";
const REV_PARAM = "__nstrev";
const SCOPE_PATH = new URL(self.registration.scope).pathname;
const LEGACY_CACHES = ["nst-v1"];

function relPath(url) {
  let p = url.pathname;
  if (p.startsWith(SCOPE_PATH)) p = p.slice(SCOPE_PATH.length);
  else if (p.startsWith("/")) p = p.slice(1);
  try {
    p = decodeURIComponent(p);
  } catch {
  }
  return p === "" ? "index.html" : p;
}

function revKey(path, rev) {
  return `${SCOPE_PATH}${path}?${REV_PARAM}=${rev}`;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all(LEGACY_CACHES.map((k) => caches.has(k))).then((has) => {
      if (has.some(Boolean)) return self.skipWaiting();
      return undefined;
    }),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "skipWaiting") void self.skipWaiting();
  if (data && data.type === "build" && event.source) event.source.postMessage({ type: "build", build: BUILD });
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      const cache = await caches.open(CACHE);
      const keys = await cache.keys();
      await Promise.all(
        keys.map((req) => {
          const url = new URL(req.url);
          const rev = url.searchParams.get(REV_PARAM);
          const path = relPath(url);
          if (rev !== null && REVS[path] === rev) return undefined;
          return cache.delete(req);
        }),
      );
      await self.clients.claim();
    })(),
  );
});

async function revisioned(event, req, path, rev) {
  const cache = await caches.open(CACHE);
  const key = revKey(path, rev);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req, { cache: "no-cache" });
  if (res.ok && res.status === 200 && res.type === "basic") {
    event.waitUntil(cache.put(key, res.clone()).catch(() => undefined));
  }
  return res;
}

async function navigation(req) {
  const cache = await caches.open(CACHE);
  const rev = REVS["index.html"];
  try {
    const res = await fetch(req, { cache: "no-cache" });
    if (res.ok && rev) await cache.put(revKey("index.html", rev), res.clone()).catch(() => undefined);
    return res;
  } catch (err) {
    const hit = (rev && (await cache.match(revKey("index.html", rev)))) || (await cache.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    throw err;
  }
}

async function networkFirst(event, req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.status === 200 && res.type === "basic") event.waitUntil(cache.put(req, res.clone()).catch(() => undefined));
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(navigation(req));
    return;
  }
  const path = relPath(url);
  if (path === "sw.js" || path === "version.json") return;
  const rev = REVS[path];
  if (rev) event.respondWith(revisioned(event, req, path, rev));
  else event.respondWith(networkFirst(event, req));
});
