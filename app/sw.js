/* =========================================================
   Level Up K with MiAe Ssem — Service Worker
   ・アプリ本体をプリキャッシュ（オフラインで起動）
   ・旅の韓国語スタジオの音声は初回に取り込み、Range 要求にも応答
   ・バージョンが変わったら古いキャッシュを掃除
   ========================================================= */
const VERSION = "1.0.38";
/* VERSION は画面に出すアプリのバージョン、CACHE_REV はキャッシュだけを更新的するためのリビジョン。
   2026-12-21: 経歴年数・西暦の自動計算（index.html・app.js・level-test.html）と v1.0.38、
   オープン特典（教材費半額＝第1学期〔4〜6月〕のみ対象）の文言修正に伴い、
   古い HTML / app.js がキャッシュから使われないようにする。
   2026-12-24: 旅の韓国語スタジオ（体験版）の iOS Safari / iPhone Chrome での音声再生、
   iframe のマイク許可（allow="microphone; autoplay"）、体験版のマイク案内の修正に伴い、
   古い app/index.html・travel-studio/index.html がキャッシュから使われないようにする。
   2026-12-24 FAQ: 旅の韓国語スタジオの FAQ に「音声が聞こえない・マイクが反応しないときは？」
   （faqQ0/faqA0・JA/EN）を追加したので、古い travel-studio/index.html が
   キャッシュから使われないように CACHE_REV を更新する。
   2026-12-24 P1-1〜P1-4: アプリの「ことばカード 450まい」カードに日本語版の購入ボタン・
   発売記念特典を追加し、教材音声ページの案内を更新、レベルテストの結果画面の
   リンク・言語を直したので、古い index.html・level-test.html・app.js が
   キャッシュから使われないように CACHE_REV を更新する。
   2026-12-25: 「ことばカード 450まい」カードに英語版（ASIN B0HXPV8LJG）の購入ボタンを
   追加し、app.js に言語で購入リンクを切り替える処理（data-href-ja / data-href-en）を
   入れたので、古い index.html・app.js がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-26: 旅の韓国語スタジオ（体験版）に、はじめの ひと巡り・安心の ことば（「まちがえても大丈夫」「カード登録・自動課金なし」）を
   追加し、クイズの選択肢に番号（①〜④）・番号つき解説・「もう一度解く」を追加したので、
   古い travel-studio/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-26 (b): 旅の韓国語スタジオ（体験版）のヒーローにひとことコピー、はじめの ひと巡りに静かな練習のヒント・現職講師の添削（回数券・別売）の案内を
   追加したので、古い travel-studio/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-26 (c): 旅の韓国語スタジオ（体験版）のヒーローに「旅ですぐ使える表現を、まずは1日1フレーズから。」を追加したので、
   古い travel-studio/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-26 (d) Phase4: 旅の韓国語スタジオ（体験版）の 2. 会話 に「集中リスニング（대사 가리기）」トグルと
   「チャットで練習（選択式ミニ会話・1・2課）」、ヒーローの下に「今月の季節フレーズ・毎日同じ時間に5分」を
   追加したので、古い travel-studio/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-28: 教会イベント割引をドリームキッズパーティー・ドリパーサンデーの2つに変更し、割引計算機の3つ目ボタンを削除、
   割引後料金を+500円に改定（イベント割引は最大 −1,000円／月・合計 −3,000円）したので、
   古い app/index.html・assets/app.js がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-28 (b): #/classroom に土曜日の時間割カード（日英）を追加し、ヒーロー・教室案内の
   クラス定員表記を公式チラシと同じ「1クラス3〜6名」にそろえたので、
   古い index.html・assets/app.css がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-28 (c): レベルテスト（level-test.html）の結果画面に「Before → After（現実的な変化）」と
   「毎日5〜10分の学習プラン」を追加したので、古い level-test.html がキャッシュから使われないように
   CACHE_REV を更新する。
   2026-12-28 (d): 受講料表から「割引後（最大）」列を外して通常月謝だけにし、割引の内訳
   （イベント1回 −500円／2回 −1,000円・教会メンバーと家族 −1,000円・家族受講 −1,000円・
   最大 −3,000円）を整理。ことば・ぬりえブック第2巻（しょくぶつ・きせつ）の表紙・購入ボタンを追加し、
   添削の利用条件と支払い方法の案内をそろえたので、古い app/index.html・assets/app.css・
   画像がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-28 (e): 割引の内訳を「3つの割引」に対応する ①②③ の3行（①イベント参加は1回 −500円／2回とも −1,000円の
   どちらか一方のみ適用）に整理し、PWA の計算機ラベル・注記の文言をそろえたので、
   古い app/index.html・assets/app.js・assets/app.css がキャッシュから使われないように CACHE_REV を更新する。
   あわせて CORE の画像3枚（diary-adv-cover.jpg?v=20261214b・wordbook-vol2-ja/en.jpg?v=20261228d）の
   キャッシュキーを app/index.html の src と完全に一致させ、fetch では画像・アセットに限り
   ignoreSearch のフォールバックでも探せるようにする。
   2026-12-28 (f): 受講料（#sebome-fees・#sebome-adult・#online）と PWA #/classroom に、
   グループレッスン（対面・オンラインとも）の月単位の支払いバッジと、月単位の前払い・
   自己都合で休んだ場合の返金/振替なし（オンラインは復習・宿題・録画でフォロー）の
   案内を追加したので、古い index.html・assets/app.css・assets/app.js・
   app/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-28 (g): グループの「月単位でのお支払い（都度払いではありません）」バッジが
   デスクトップで1行に収まるよう、#sebome-fees のグループ列幅と #online（ホーム・PWA）の
   3列のグループ列幅を調整し、1行に収まらない幅の日本語は auto-phrase で「ん）」だけが
   次の行に落ちないようにしたので、古い index.html・css/style.css・app/index.html・
   assets/app.css がキャッシュから使われないように CACHE_REV を更新する。
   2026-12-30 (a): 教材画面の「旅の韓国語会話スタジオ」の直後に、新発売の「ソウルさんぽ」カード
   （表紙画像 assets/seoul-stroll-cover.jpg・2つの STORES 購入ボタン）を app/index.html に追加したので、
   古い app/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2027-01-01 (a): 2027-01-01 定価移行（ダイアリー紙 ¥1,485・PDF ¥1,200・旅スタジオ／添削チケット ¥1,980 定価表示、
   「価格は2027年1月時点」「ご注文は2027年1月中のお届け予定」等）と ことばカード450 英語版価格（¥2,200／$25.99）を
   app/index.html に反映したので、古い app/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2027-01-01 (b): PWA 教材画面の「教材・書籍 音声ページ」カードのリンク先を、
   v3.2 ホームで削除された旧 #audio から現行の #books（教材 ／ BOOKS & AUDIO）へ変更し、
   ボタン文言を「教材・音声ページの一覧を開く」に合わせたので、
   古い app/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2027-01-01 (c): PWA 学習画面の「教材・書籍 音声ページ」カード（app/index.html）の
   タイトル・サブ・本文・ボタン文言を、リンク先の #books（教材 ／ BOOKS & AUDIO）の
   実際の内容（Amazon／STORES の購入案内と QR 音声つきの本の一覧）に合わせて
   「教材・書籍のご案内」に書き直したので、古い app/index.html がキャッシュから
   使われないように CACHE_REV を更新する。
   2027-01-02 (a): 30秒 韓国語タイプ診断（app/type-shindan.html）を新設し、PWA のキャッシュ対象
   CORE に追加したので、古い app/index.html がキャッシュから使われないように CACHE_REV を更新する。
   2027-01-02 (b): PWA お問い合わせ画面の KakaoTalk チャンネル追加ボタンを、チャット直結の
   https://pf.kakao.com/_DAxoeX/chat（target=_blank / rel=noopener noreferrer）に差し替えたので、
   古い app/index.html がキャッシュから使われないように CACHE_REV を更新する。 */
const CACHE_REV = "20270102b";
const CACHE = "luk-app-v" + VERSION + "-" + CACHE_REV;
const AUDIO_CACHE = "luk-audio-v" + VERSION;

/* アプリの核になるファイル（index.html からの相対） */
const CORE = [
  "./",
  "./index.html",
  "./assets/app.css?v=20261228g",
  "./assets/app.js?v=20261228g",
  "./manifest.webmanifest",
  "./level-test.html",
  "./type-shindan.html",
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
  "./assets/diary-adv-cover.jpg?v=20261214b",
  "./assets/diary-spread.jpg",
  "./assets/wordbook-vol1-ja.jpg",
  "./assets/wordbook-vol1-en.jpg",
  "./assets/wordbook-vol2-ja.jpg?v=20261228d",
  "./assets/wordbook-vol2-en.jpg?v=20261228d",
  "./assets/wordbook-vol3-ja.jpg",
  "./assets/wordbook-vol3-en.jpg",
  "./assets/wordbook-spread-ja.jpg",
  "./assets/wordbook-spread-en.jpg",
  "./assets/hanok.jpg",
  "./assets/seoul-stroll-cover.jpg"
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

/* Range 要求（<audio> のシーク）に、キャッシュした音声から 206 で応答。
   Range の無い通常の GET には 200 で全体を返す（RFC 7233: 206 は Range 要求のときだけ）。
   Safari は Range の無い 206 を正しく扱えないことがあるため、ここを取り違えない。 */
async function respondWithRange(request, cached) {
  const buffer = await cached.arrayBuffer();
  const size = buffer.byteLength;
  const type = cached.headers.get("Content-Type") || "audio/mp4";
  const common = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable"
  };
  const range = request.headers.get("range") || "";
  if (!range) {
    return new Response(buffer, {
      status: 200,
      headers: Object.assign({}, common, { "Content-Length": String(size) })
    });
  }
  const match = /bytes=(\d*)-(\d*)/.exec(range);
  let start = 0;
  let end = size - 1;
  if (match) {
    if (!match[1] && match[2]) {
      /* bytes=-500 は「末尾から500バイト」 */
      const n = parseInt(match[2], 10);
      start = Math.max(0, size - (isNaN(n) ? 0 : n));
    } else {
      if (match[1]) start = parseInt(match[1], 10);
      if (match[2]) end = parseInt(match[2], 10);
      if (isNaN(start) || start < 0) start = 0;
      if (isNaN(end) || end >= size) end = size - 1;
    }
  }
  if (size === 0 || start >= size || start > end) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: Object.assign({}, common, { "Content-Range": "bytes */" + size })
    });
  }
  const chunk = buffer.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: Object.assign({}, common, {
      "Content-Length": String(chunk.byteLength),
      "Content-Range": "bytes " + start + "-" + end + "/" + size
    })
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
      /* ?v= が変わった音声を差し替えたとき、古い版を返さないよう完全一致を先に見る */
      const cached = (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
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

  /* それ以外：キャッシュ優先＋裏で更新（stale-while-revalidate）
     2026-12-28: app/index.html の src に付く ?v= と CORE のキーがずれても（例：diary-adv-cover.jpg?v=20261214b・
     wordbook-vol2-ja/en.jpg?v=20261228d）、初回オフラインから表示できるよう、
     完全一致で見つからない画像・アセットは ignoreSearch: true でも探す。 */
  const isStaticAsset = /\.(?:jpe?g|png|svg|webp|gif|ico)$/i.test(url.pathname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let cached = await cache.match(request, { ignoreSearch: false });
    if (!cached && isStaticAsset) {
      cached = await cache.match(request, { ignoreSearch: true });
    }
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
