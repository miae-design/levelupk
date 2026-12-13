/* =========================================================
   Level Up K with MiAe Ssem — Service Worker
   ・アプリ本体をプリキャッシュ（オフラインで起動）
   ・旅の韓国語スタジオの音声は初回に取り込み、Range 要求にも応答
   ・バージョンが変わったら古いキャッシュを掃除
   ========================================================= */
const VERSION = "1.0.27";
const CACHE = "luk-app-v" + VERSION;
const AUDIO_CACHE = "luk-audio-v" + VERSION;

/* アプリの核になるファイル（index.html からの相対） */
const CORE = [
  "./",
  "./index.html",
  "./assets/app.css",
  "./assets/app.js",
  "./manifest.webmanifest",
  "./level-test.html",
  "./travel-studio/index.html",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/favicon.svg",
  "./assets/og-image.png",
  "./assets/parking-map.png",
  "./assets/teacher.jpg",
  "./assets/teacher-dong.jpg",
  "./assets/diary-cover.jpg",
  "./assets/diary-adv-cover.jpg",
  "./assets/diary-spread.jpg",
  "./assets/wordbook-vol1-ja.jpg",
  "./assets/wordbook-vol1-en.jpg",
  "./assets/wordbook-vol3-ja.jpg",
  "./assets/wordbook-vol3-en.jpg",
  "./assets/wordbook-spread-ja.jpg",
  "./assets/wordbook-spread-en.jpg",
  "./assets/hanok.jpg"
];

/* 音声（2MB 程度）。失敗してもインストールは止めない */
const AUDIO_FILES = ["./travel-studio/audio/trial-d746b170.m4a"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    const audio = await caches.open(AUDIO_CACHE);
    for (const url of AUDIO_FILES) {
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (res && res.ok) await audio.put(url, res.clone());
      } catch (err) {
        /* オフライン時に音声だけ取れなくても、アプリ本体は使えるようにする */
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => {
      if (key !== CACHE && key !== AUDIO_CACHE) return caches.delete(key);
      return null;
    }));
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.disable(); } catch (err) { /* noop */ }
    }
    await self.clients.claim();
  })());
});

/* Range 要求（<audio> のシーク）に、キャッシュした音声から 206 で応答 */
async function respondWithRange(request, cached) {
  const buffer = await cached.arrayBuffer();
  const size = buffer.byteLength;
  const range = request.headers.get("range") || "";
  const match = /bytes=(\d*)-(\d*)/.exec(range);
  let start = 0;
  let end = size - 1;
  if (match) {
    if (match[1]) start = parseInt(match[1], 10);
    if (match[2]) end = parseInt(match[2], 10);
    if (isNaN(start) || start < 0) start = 0;
    if (isNaN(end) || end >= size) end = size - 1;
  }
  if (start > end) start = 0;
  const chunk = buffer.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mp4",
      "Content-Length": String(chunk.byteLength),
      "Content-Range": "bytes " + start + "-" + end + "/" + size,
      "Accept-Ranges": "bytes"
    }
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;      /* 外部リンクはそのまま */

  /* 画面遷移：ネットワーク優先、オフラインならキャッシュの index.html
     2026-12-10 修正: アプリ本体（/app/, /app/index.html）を開いたときだけ ./index.html を
     上書きする。スタジオ（/app/travel-studio/）などの画面遷移でアプリの入口キャッシュが
     スタジオHTMLに置き換わり、オフライン時にアプリが壊れるバグを止める。 */
  if (request.mode === "navigate") {
    const shellPath = url.pathname.replace(/\/+$/, "");
    const isShell = shellPath.endsWith("/app") || shellPath.endsWith("/app/index.html");
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (isShell) {
          const cache = await caches.open(CACHE);
          cache.put("./index.html", fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (err) {
        const cache = await caches.open(CACHE);
        const cached = await cache.match("./index.html") || await cache.match("./");
        if (cached) return cached;
        return new Response("オフラインです。/ Offline.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  const isAudio = /\.(m4a|mp3|wav)$/i.test(url.pathname);

  if (isAudio) {
    event.respondWith((async () => {
      const cache = await caches.open(AUDIO_CACHE);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return respondWithRange(request, cached);
      try {
        const fresh = await fetch(request);
        if (fresh && (fresh.ok || fresh.status === 206)) {
          if (fresh.status === 200) cache.put(request.url, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (err) {
        const fallback = await caches.match(request, { ignoreSearch: true });
        if (fallback) return respondWithRange(request, fallback);
        return new Response("", { status: 504 });
      }
    })());
    return;
  }

  /* それ以外：キャッシュ優先＋裏で更新（stale-while-revalidate） */
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: false });
    const network = fetch(request).then((res) => {
      if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
      return res;
    }).catch(() => null);
    if (cached) return cached;
    const fresh = await network;
    if (fresh) return fresh;
    return new Response("オフラインです。/ Offline.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
