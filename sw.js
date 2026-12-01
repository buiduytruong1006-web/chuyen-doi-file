// Service worker - Chuyển đổi file: chạy offline + nhận file "Chia sẻ tới" từ app khác.
// PHIEN được CHUAN_BI.ps1 thay mỗi lần đóng gói (đổi phiên = điện thoại tải bản mới).
const PHIEN = "cdf-202612011930";
const LOI = ["./", "index.html", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "vendor/pdf.worker.min.mjs"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PHIEN).then((c) => c.addAll(LOI)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("cdf-") && k !== PHIEN && k !== "cdf-chia-se") await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;                       // Claude API...: để trình duyệt tự xử lý
  if (e.request.method === "POST" && u.pathname.endsWith("/chia-se")) {
    e.respondWith((async () => {
      const f = await e.request.formData();
      const c = await caches.open("cdf-chia-se");
      let i = 0;
      for (const t of f.getAll("tep")) {
        if (!(t instanceof File)) continue;
        await c.put(new Request(`./__chia_se/${Date.now()}_${i++}?ten=${encodeURIComponent(t.name)}`),
          new Response(t, { headers: { "content-type": t.type || "application/octet-stream" } }));
      }
      return Response.redirect("./?chia-se=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET") return;
  // app (trang, mã): mạng trước để nhận bản mới, mất mạng thì dùng bản đã lưu.
  // thư viện nặng (vendor/: Tesseract, gói tiếng Việt): bản đã lưu trước, chưa có thì tải rồi lưu.
  const thuVien = u.pathname.includes("/vendor/");
  e.respondWith((async () => {
    const c = await caches.open(PHIEN);
    if (thuVien) {
      const co = await c.match(e.request);
      if (co) return co;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }
    try {
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || (await c.match("index.html")) || Response.error();
    }
  })());
});
