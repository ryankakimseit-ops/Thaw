// Shows Thaw's reminders. It does not cache anything.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Thaw', { body: d.body || 'A new word is frozen.', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'thaw' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(w => w[0] ? w[0].focus() : clients.openWindow('/')));
});
