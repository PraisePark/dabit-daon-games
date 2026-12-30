// 한 번 열어 본 화면은 인터넷이 약해도 열리도록 저장해 두는 파일
const CACHE = "hub-v4";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "./index.html", "./manifest.json", "./icons/icon-192.png?v=2"]))); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // 게임 화면(html)은 항상 새 버전이 있는지 먼저 확인해요
  const html = e.request.mode === "navigate" || e.request.url.split("?")[0].endsWith(".html");
  const net = html ? fetch(e.request.url, { cache: "no-cache" }) : fetch(e.request);
  e.respondWith(net.then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
