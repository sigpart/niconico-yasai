var CACHE = 'nny-admin-v2';
var PRECACHE = ['/admin/', '/admin/index.html'];

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(c) { return c.addAll(PRECACHE); })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE; }).map(function(k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).catch(function() {
      return caches.match(e.request).then(function(r) {
        return r || caches.match('/admin/');
      });
    })
  );
});

// メインスレッドからのメッセージ受信
self.addEventListener('message', function(e) {
  var data = e.data || {};

  // 新規注文通知
  if (data.type === 'NOTIFY_NEW_ORDERS') {
    var orders = data.orders || [];
    var count = data.count || orders.length;
    var title = count === 1 ? '🛒 新しい注文が入りました' : '🛒 新しい注文が ' + count + ' 件入りました';
    var body = orders.map(function(o) {
      var items = (o.items || []).map(function(it) {
        return (it.ja || it.name || '商品') + ' ×' + it.qty;
      }).join('、');
      return (o.store || o.name || '') + (items ? ' — ' + items : '');
    }).join('\n');

    e.waitUntil(
      self.registration.showNotification(title, {
        body: body,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: 'nny-new-order',
        renotify: true,
        data: { url: '/admin/' }
      })
    );
  }

  // バッジ更新
  if (data.type === 'UPDATE_BADGE') {
    var cnt = data.count || 0;
    if ('setAppBadge' in self.registration) {
      e.waitUntil(
        cnt > 0
          ? self.registration.setAppBadge(cnt)
          : self.registration.clearAppBadge()
      );
    } else if ('setAppBadge' in navigator) {
      cnt > 0 ? navigator.setAppBadge(cnt).catch(function(){}) : navigator.clearAppBadge().catch(function(){});
    }
  }
});

// 通知クリックでアプリを開く
self.addEventListener('notificationclick', function(e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/admin/';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf('/admin/') !== -1 && 'focus' in list[i]) {
          return list[i].focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});
