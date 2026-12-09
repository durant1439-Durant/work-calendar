"use strict";
importScripts("./planner-core.js");
const cacheName =
  "moaru-employee-v2.6-alert-permission-" + new URL(self.registration.scope).pathname;
const shell = [
  "index.html",
  "desk.css",
  "classic.js",
  "original.css",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "natural-input.js",
  "korean-holidays.js",
  "planner-core.js",
  "desk.js",
  "editor.js",
  "local-tools.js",
  "controller.js",
  "vendor/korean-lunar-calendar.min.js",
  "vendor/fflate.js",
  "vendor/tesseract.min.js",
  "vendor/worker.min.js",
  "vendor/tesseract-core-lstm.wasm.js",
  "vendor/kor.traineddata.gz",
  "vendor/eng.traineddata.gz",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll(
          shell.map(
            (path) =>
              new Request(new URL(path, self.registration.scope), {
                cache: "reload",
                redirect: "error",
              }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !u.href.startsWith(self.registration.scope))
    return;
  const path = u.pathname.slice(
    new URL(self.registration.scope).pathname.length,
  );
  if (e.request.mode === "navigate" && (!path || path === "index.html")) {
    e.respondWith(
      caches
        .open(cacheName)
        .then(
          async (c) =>
            (await c.match(new URL("index.html", self.registration.scope))) ||
            fetch(e.request),
        ),
    );
    return;
  }
  if (shell.includes(path))
    e.respondWith(
      caches
        .open(cacheName)
        .then(
          async (c) =>
            (await c.match(new URL(path, self.registration.scope))) ||
            fetch(e.request),
        ),
    );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const { id, origin } = e.notification.data || {};
      if (id && ["done", "snooze"].includes(e.action)) {
        await change((s) => {
          const i = s.items.find((x) => x.id === id && !x.deletedAt);
          if (!i) return;
          if (e.action === "done") setDone(i, origin, true);
          else
            s.snoozes[id + "|" + origin + "|later"] = {
              id,
              origin,
              at: Date.now() + 600000,
            };
        });
        return;
      }
      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const client = clients.find((c) =>
        c.url.startsWith(self.registration.scope),
      );
      if (client) {
        await client.focus();
        client.postMessage({ openId: id, origin });
        return;
      }
      const u = new URL("./", self.registration.scope);
      if (id) {
        u.searchParams.set("item", id);
        u.searchParams.set("origin", origin);
      }
      await self.clients.openWindow(u.href);
    })(),
  );
});
