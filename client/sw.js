/* Tác nghiệp: cho màn hình làm việc mở được khi mất mạng.
   Chỉ giữ khung trang và mã chạy của màn hình làm việc, không giữ dữ liệu nào. Dữ liệu (đã khóa) do trang tự giữ khi người dùng bật "Dùng khi mất mạng".
   Luôn lấy bản mới từ máy chủ trước; chỉ khi mất mạng mới dùng bản đã giữ. */
var C = "tn-shell-v7", FILES = ["/e2ee.js", "/auth.js", "/shim.js", "/notes.js", "/kpi.js", "/ngan-ui.js", "/manifest.webmanifest", "/icon.svg"];
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("tn-shell-") === 0 && k !== C; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url), key = null;
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  if (u.pathname === "/app" || u.pathname === "/app/") key = "/app";
  else if (FILES.indexOf(u.pathname) >= 0) key = u.pathname;
  if (!key) return; // mọi trang, tệp và dữ liệu khác đi thẳng tới máy chủ
  e.respondWith(fetch(r).then(function (res) {
    if (res.ok && res.type === "basic" && !res.redirected) { var cp = res.clone(); e.waitUntil(caches.open(C).then(function (c) { return c.put(key, cp); })); }
    return res;
  }, function (err) {
    return caches.open(C).then(function (c) { return c.match(key); }).then(function (m) { if (m) return m; throw err; });
  }));
});
