const CACHE_NAME = 'waterbuddy-v32';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// Install - force takeover
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS).catch(err => {
        console.log('Cache addAll error (non-fatal):', err);
      });
    })
  );
});

// Activate - clean old caches and claim all
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch - NETWORK FIRST for everything to ensure fresh content
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/') || event.request.url.includes('google-analytics')) return;

  event.respondWith(
    fetch(event.request).then(response => {
      // Cache successful responses
      if (response && response.status === 200) {
        const responseClone = response.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseClone);
        });
      }
      return response;
    }).catch(() => {
      // Offline fallback
      return caches.match(event.request).then(cached => {
        if (cached) return cached;
        if (event.request.headers.get('accept')?.includes('text/html')) {
          return caches.match('/index.html');
        }
        return new Response('Offline');
      });
    })
  );
});

// Push notifications
self.addEventListener('push', event => {
  const options = {
    body: event.data ? event.data.text() : '该喝水啦！水灵宝在等你～',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'water-reminder',
    requireInteraction: false,
    actions: [
      { action: 'record', title: '💧 +200ml' },
      { action: 'snooze', title: '⏰ 稍后' }
    ],
    data: { timestamp: Date.now() }
  };
  event.waitUntil(
    self.registration.showNotification('💧 水灵宝提醒', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'record') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then(clients => {
        clients.forEach(client => {
          client.postMessage({ action: 'record', amount: 200 });
        });
        if (clients.length === 0) return self.clients.openWindow('/');
        else return clients[0].focus();
      })
    );
  } else if (event.action === 'snooze') {
    event.waitUntil(
      new Promise(resolve => {
        setTimeout(() => {
          self.registration.showNotification('💧 水灵宝还在等你', {
            body: '刚才的提醒你没来得及，现在喝一杯吧～',
            icon: '/icons/icon-192.png',
            tag: 'water-reminder-snooze',
            actions: [
              { action: 'record', title: '💧 +200ml' },
              { action: 'snooze', title: '⏰ 再等会' }
            ]
          });
          resolve();
        }, 30 * 60 * 1000);
      })
    );
  } else {
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then(clients => {
        if (clients.length > 0) return clients[0].focus();
        return self.clients.openWindow('/');
      })
    );
  }
});

// Periodic background sync
self.addEventListener('periodicsync', event => {
  if (event.tag === 'water-reminder-sync') {
    event.waitUntil(
      self.registration.showNotification('💧 水灵宝提醒', {
        body: '记得喝水哦！你的水灵宝在等着你～',
        icon: '/icons/icon-192.png',
        tag: 'water-reminder',
        actions: [
          { action: 'record', title: '💧 +200ml' },
          { action: 'snooze', title: '⏰ 稍后' }
        ]
      })
    );
  }
});
