// Offline support: the app shell is cached so the app works without Wi-Fi.
// Pages: try the network first (to get updates), fall back to the cached copy.
// Files (scripts, styles, icons): use the cached copy, fetch and cache if missing.
const CACHE = 'therapy-hub-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

// Photos for Names and Faces, so the task works offline the first time too.
const FACES = [
  'dana', 'diane', 'debbie', 'carl', 'curtis', 'cole', 'pete', 'paul', 'phil', 'bill', 'bob', 'brad', 'tina', 'tess', 'terri',
  'frank', 'fred', 'floyd', 'mike', 'mark', 'max', 'faye', 'fran', 'flo', 'al', 'andy', 'abe', 'sally', 'sue', 'sarah',
  'joe', 'jack', 'jim', 'sam', 'stella', 'sid', 'molly', 'mel', 'mabel',
].map((n) => `./faces/${n}.jpg`);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL).then(() => Promise.allSettled(FACES.map((f) => c.add(f)))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
