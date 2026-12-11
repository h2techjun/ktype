/* K-Type service worker — MS 스토어(PWABuilder) 요건 + 오프라인 셸.
 *
 * 전략
 *  - 내비게이션(index.html): 네트워크 우선, 실패하면 캐시된 셸. 새 배포가 즉시 보이게.
 *  - /ktype/assets/* : 캐시 우선. Vite 가 파일명에 콘텐츠 해시를 박아 내용이 바뀌면
 *    이름도 바뀌므로 한 번 받은 파일은 영구히 안전하다.
 *  - 그 외(manifest·아이콘): 네트워크 우선 + 캐시 보관.
 * 캐시 이름을 올리면 activate 에서 옛 캐시를 지운다. 게임 로직은 전부 클라이언트라
 * 셸만 있으면 오프라인에서도 끝까지 돈다.
 */
const CACHE = "ktype-v4";
const BASE = "/ktype/";
const SHELL = [BASE, BASE + "manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(BASE, copy));
          return res;
        })
        .catch(() => caches.match(BASE)),
    );
    return;
  }

  if (url.pathname.startsWith(BASE + "assets/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req)),
  );
});
