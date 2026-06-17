const CACHE = 'orbitahr-shell-v3';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(OFFLINE_URL))
  );
  self.skipWaiting();
});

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

  if (request.method !== 'GET' || url.origin !== location.origin) return;

  // Static Next.js bundles: network-first so deploys/HMR never serve stale chunks
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then((c) => c.put(request, clone));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // API calls: network-first, 503 JSON on failure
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

  // Page navigations: network-first, offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((r) => r ?? fetch(request))
      )
    );
  }
});

// Push notifications
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch {}
  const title = data.title ?? 'OrbitaHR';
  const body = data.body ?? '';
  const url = data.url ?? '/';
  const options = {
    body,
    icon: '/android-chrome-192x192.png',
    badge: '/favicon-32x32.png',
    data: { url },
    requireInteraction: false,
  };
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      // Relay push to all open tabs so they can show an in-app toast
      self.clients.matchAll({ type: 'window' }).then((wins) => {
        wins.forEach((w) => w.postMessage({ type: 'PUSH_NOTIFICATION', title, body, url }));
      }),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/';
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((wins) => {
        const existing = wins.find((w) => w.url.includes(url) && 'focus' in w);
        if (existing) return existing.focus();
        return self.clients.openWindow(url);
      }),
  );
});

// Background sync: flush both attendance check-ins and leave requests
self.addEventListener('sync', (event) => {
  if (event.tag === 'attendance-sync') {
    event.waitUntil(flushPendingCheckIns());
  }
  if (event.tag === 'leave-sync') {
    event.waitUntil(flushPendingLeaves());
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

async function flushPendingLeaves() {
  const db = await openIdb();
  const tx = db.transaction('pending-leaves', 'readwrite');
  const store = tx.objectStore('pending-leaves');
  const all = await promisify(store.getAll());
  for (const item of all) {
    try {
      const res = await fetch('/api/leave/request', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(item.authHeader ? { Authorization: item.authHeader } : {}),
          ...(item.tenantSlug ? { 'X-Tenant-Slug': item.tenantSlug } : {}),
        },
        body: JSON.stringify(item.body),
      });
      if (res.ok) {
        await promisify(store.delete(item.id));
        // Notify all clients so the leave list refreshes
        const clients = await self.clients.matchAll({ type: 'window' });
        clients.forEach((c) => c.postMessage({ type: 'LEAVE_SYNCED' }));
      }
    } catch {
      // Will retry on next sync event
    }
  }
}

// Minimal IndexedDB helpers — version 2 adds pending-leaves store
function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('orbitahr-offline', 2);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      if (!db.objectStoreNames.contains('pending-checkins')) {
        db.createObjectStore('pending-checkins', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('pending-leaves')) {
        db.createObjectStore('pending-leaves', { keyPath: 'id', autoIncrement: true });
      }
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
