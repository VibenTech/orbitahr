const CACHE = 'wsp-shell-v1';
const OFFLINE_URL = '/offline';

// Pre-cache the offline page so we can serve it without a network
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(OFFLINE_URL))
  );
  // Activate immediately — don't wait for old tabs to close
  self.skipWaiting();
});

// Remove stale cache versions on activation
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only intercept same-origin GET requests
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  // ── Static Next.js bundles: cache-first ──────────────────────────────────
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE).then((c) => c.put(request, clone));
            }
            return res;
          })
      )
    );
    return;
  }

  // ── API calls: network-first, 503 JSON on failure ────────────────────────
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response(
          JSON.stringify({ success: false, message: 'You are offline. Please check your connection.' }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );
    return;
  }

  // ── Page navigations: network-first, offline fallback ────────────────────
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((r) => r ?? fetch(request))
      )
    );
  }
});

// ── Background sync: flush pending attendance check-ins ──────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'attendance-sync') {
    event.waitUntil(flushPendingCheckIns());
  }
});

async function flushPendingCheckIns() {
  const db = await openIdb();
  const tx = db.transaction('pending-checkins', 'readwrite');
  const store = tx.objectStore('pending-checkins');
  const all = await promisify(store.getAll());
  for (const item of all) {
    try {
      const res = await fetch('/api/attendance/enhanced/check-in', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.body),
      });
      if (res.ok) await promisify(store.delete(item.id));
    } catch {
      // Will retry on next sync event
    }
  }
}

// Minimal IndexedDB helpers (no external lib in SW scope)
function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('wsp-offline', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('pending-checkins', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
