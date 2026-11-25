self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, tag, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/nuujang-small.png",
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url ?? "/",
    self.location.origin,
  );
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const tab = windows.find(
        (client) => new URL(client.url).origin === url.origin,
      );
      if (tab) {
        const navigated = await tab.navigate(url.href).catch(() => null);
        if (navigated) return navigated.focus();
      }
      return self.clients.openWindow(url.href);
    })(),
  );
});
