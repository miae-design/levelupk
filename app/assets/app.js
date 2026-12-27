/* =========================================================
   Level Up K with MiAe Ssem — 統合 PWA アプリ (app.js)
   ・5タブ + ツール（レベルテスト / 旅の韓国語スタジオ）
   ・JP / EN 表示切替、インストール導線、割引計算、SW 登録
   ========================================================= */
(function () {
  "use strict";

  var APP_VERSION = "1.0.38";
  var STORE_KEY = "luk-app-lang";

  /* 2026-12-21：経歴年数・西暦を「いまの年」から自動計算する（公式サイト js/app.js と同じ考え方）
     - 経歴年数 = 西暦 − 2011（例：2026年 → 15年、2027年 → 16年）
     - 画面の data-en / data-ja に書いた {years} / {year} を置き換える */
  var EXP_START_YEAR = 2011;
  function expYears() {
    return Math.max(1, new Date().getFullYear() - EXP_START_YEAR);
  }
  function currentYear() {
    return new Date().getFullYear();
  }
  function fillYears(value) {
    if (typeof value !== "string") return value;
    return value
      .replace(/\{years\}/g, String(expYears()))
      .replace(/\{year\}/g, String(currentYear()));
  }

  /* ---------------- ルート定義 ---------------- */
  var ROUTES = {
    home: { tab: "home", title: { ja: "ホーム", en: "Home" } },
    study: { tab: "study", title: { ja: "学習", en: "Study" } },
    classroom: { tab: "classroom", title: { ja: "教室", en: "Classroom" } },
    books: { tab: "books", title: { ja: "教材", en: "Books" } },
    contact: { tab: "contact", title: { ja: "お問合せ", en: "Contact" } },
    "level-test": { tab: "study", tool: "level-test", title: { ja: "1分レベルテスト", en: "1-minute level test" } },
    travel: { tab: "study", tool: "travel", title: { ja: "旅の韓国語 12課", en: "Travel Korean · 12" } }
  };

  /* 旧サイトのアンカー → アプリ内ルート */
  var LEGACY = {
    home: "home", top: "home", main: "home",
    sebome: "classroom", "sebome-fees": "classroom", online: "classroom",
    profile: "home", books: "books", audio: "study", wordcards: "books",
    "diary-vol1": "books", contact: "contact", study: "study", classroom: "classroom"
  };

  var state = { lang: "ja", route: "home", toolLang: { "level-test": null, travel: null } };
  var els = {};
  var deferredPrompt = null;

  /* ---------------- 小道具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function store(key, val) {
    try {
      if (val === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, val);
    } catch (e) { /* 保存できない環境では何もしない */ }
    return null;
  }
  var toastTimer = null;
  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove("is-on"); }, 2400);
  }

  /* ---------------- 講師2名の切り替え（2026-12-11） ---------------- */
  var INSTRUCTORS = { miae: "profile-miae", dong: "profile-dong" };

  function showInstructor(who, opts) {
    var id = INSTRUCTORS[who];
    var target = id ? document.getElementById(id) : null;
    if (!target) return false;
    $$(".duo__card[data-who]").forEach(function (b) {
      var on = b.getAttribute("data-who") === who;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    Object.keys(INSTRUCTORS).forEach(function (k) {
      var panel = document.getElementById(INSTRUCTORS[k]);
      if (panel) panel.classList.toggle("is-on", k === who);
    });
    if (opts && opts.hash && (location.hash || "").indexOf("#/home") === 0) {
      try { history.replaceState(null, "", "#/home?to=" + id); } catch (e) { /* noop */ }
    }
    if (opts && opts.scroll) {
      /* v1.0.9: カードを押したら、その人のプロフィールが画面の先頭に来るように移動する */
      setTimeout(function () {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        try {
          target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        } catch (e) {
          target.scrollIntoView();
        }
      }, 40);
    }
    return true;
  }

  /* ---------------- 自動翻訳よけ（固有名詞） 2026-12-14 ----------------
     ブラウザの自動翻訳が、教室名・ブランド名・先生の名前まで訳してしまわないように、
     画面上のテキストノードのうち固有名詞だけを <x-np class="notranslate" translate="no"> で包む。
     ・span ではなく x-np を使う（「.appbar__brand span」などの既存 CSS に当てないため）
     ・言語を切り替えたときは、先に自分の包みを外してから包み直す（二重包みの防止） */
  var PN_TERMS = [
    "Level Up K with MiAe Ssem",
    "Level Up K",
    "LEVEL UP K with MiAe Ssem",
    "LEVEL UP K",
    "MiAe Ssem",
    "MiAe Lee",
    "Lee Miae",
    "MiAe",
    "Dong Ssem",
    "DongSeok Lee",
    "Lee Dongseok",
    "Dongseok",
    "Sebome Korean Classroom",
    "Sebome Korean Class",
    "Sebome",
    "セボメ韓国語教室",
    "セボメ",
    "새봄에 한국어 교실",
    "새봄에",
    "李 美愛",
    "李美愛",
    "李 銅錫",
    "李銅錫",
    "이미애",
    "이동석",
    "미애쌤",
    "미애 쌤",
    "동쌤",
    "동 쌤",
    "ミエ先生",
    "ドン先生",
    "イ・ミエ",
    "イ・ドンソク",
    "郡山グレースガーデンチャペル",
    "グレースガーデンチャペル",
    "Koriyama Grace Garden Chapel",
    "아이좋아",
    "키우미",
    "アイジョア",
    "キウミ",
    "Aijoa",
    "Kiumi",
    "スビン",
    "Subin",
    "funSTEP",
    "STORES",
    "LINE"
  ];

  var PN_RULES = PN_TERMS.map(function (term) {
    var body = term.split(/[\s\u00a0]+/).map(function (part) {
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("[\\s\\u00a0]+");
    return { re: new RegExp(body, "g"), latin: /[A-Za-z]/.test(term) };
  });

  function pnRanges(text) {
    var ranges = [];
    PN_RULES.forEach(function (rule) {
      var m;
      rule.re.lastIndex = 0;
      while ((m = rule.re.exec(text)) !== null) {
        if (!m[0]) { rule.re.lastIndex += 1; continue; }
        var start = m.index;
        var end = start + m[0].length;
        if (rule.latin) {
          var before = start > 0 ? text.charAt(start - 1) : "";
          var after = end < text.length ? text.charAt(end) : "";
          if (/[A-Za-z0-9_]/.test(before) || /[A-Za-z0-9_]/.test(after)) continue;
        }
        ranges.push({ start: start, end: end });
      }
    });
    if (!ranges.length) return ranges;
    ranges.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    var picked = [];
    var last = -1;
    ranges.forEach(function (r) {
      if (r.start < last) return;
      picked.push(r);
      last = r.end;
    });
    return picked;
  }

  var PN_SKIP_TAGS = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|TITLE|OPTION|CODE|PRE|KBD|SAMP|IFRAME)$/;

  function pnBlocked(node) {
    var el = node.parentNode;
    while (el && el.nodeType === 1) {
      var tag = el.tagName;
      if (PN_SKIP_TAGS.test(tag) || tag === "svg" || tag === "SVG" || tag === "MATH") return true;
      if (el.getAttribute("translate") === "no") return true;
      if (el.classList && el.classList.contains("notranslate")) return true;
      if (el === document.body) return false;
      el = el.parentNode;
    }
    return false;
  }

  /* フレックス／グリッドの直下のテキストは、テキストノードを分けると
     境界の空白が落ちて見た目が変わる（例：「Taught by Dong Ssem」が「byDong」）。
     その場合は分けずに、短い要素なら要素ごと翻訳しない扱いにする。 */
  function pnFlexish(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      var d = window.getComputedStyle(el).display || "";
      return d.indexOf("flex") !== -1 || d.indexOf("grid") !== -1;
    } catch (e) { return false; }
  }

  function pnUnwrap(root) {
    var wraps = root.querySelectorAll("x-np");
    for (var i = wraps.length - 1; i >= 0; i--) {
      var el = wraps[i];
      var parent = el.parentNode;
      if (!parent) continue;
      parent.replaceChild(document.createTextNode(el.textContent), el);
      parent.normalize();
    }
  }

  function pnApply(root) {
    root = root || document.body;
    if (!root) return;
    pnUnwrap(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      if (!text || !/[\S]/.test(text)) return;
      if (pnBlocked(node)) return;
      var ranges = pnRanges(text);
      if (!ranges.length) return;
      var parentEl = node.parentNode;
      if (pnFlexish(parentEl)) {
        if ((parentEl.textContent || "").length <= 80 && !parentEl.hasAttribute("translate")) {
          parentEl.setAttribute("translate", "no");
          parentEl.classList.add("notranslate");
        }
        return;
      }
      var frag = document.createDocumentFragment();
      var pos = 0;
      ranges.forEach(function (r) {
        if (r.start > pos) frag.appendChild(document.createTextNode(text.slice(pos, r.start)));
        var span = document.createElement("x-np");
        span.className = "notranslate";
        span.setAttribute("translate", "no");
        span.textContent = text.slice(r.start, r.end);
        frag.appendChild(span);
        pos = r.end;
      });
      if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
      if (node.parentNode) node.parentNode.replaceChild(frag, node);
    });
  }

  /* ---------------- 言語 ---------------- */
  /* 2026-12-21：公式サイトから ?lang=en|ja 付きで開かれたら、その言語で始める */
  function langFromUrl() {
    var v = null;
    try { v = new URLSearchParams(location.search).get("lang"); } catch (e) {}
    return (v === "en" || v === "ja") ? v : null;
  }
  function detectLang() {
    var fromUrl = langFromUrl();
    if (fromUrl) return fromUrl;
    var saved = store(STORE_KEY);
    if (saved === "ja" || saved === "en") return saved;
    var nav = (navigator.language || "ja").toLowerCase();
    return nav.indexOf("ja") === 0 ? "ja" : (nav.indexOf("ko") === 0 ? "ja" : "en");
  }

  function snapshotJa() {
    $$("[data-en]").forEach(function (el) {
      if (!el.hasAttribute("data-ja")) el.setAttribute("data-ja", el.innerHTML);
    });
    $$("[data-en-aria]").forEach(function (el) {
      if (!el.hasAttribute("data-ja-aria")) el.setAttribute("data-ja-aria", el.getAttribute("aria-label") || "");
    });
    $$("[data-en-title]").forEach(function (el) {
      if (!el.hasAttribute("data-ja-title")) el.setAttribute("data-ja-title", el.getAttribute("title") || "");
    });
  }

  function applyLang(lang, opts) {
    var en = lang === "en";
    state.lang = lang;
    document.documentElement.lang = lang;
    $$("[data-en]").forEach(function (el) {
      var ja = el.getAttribute("data-ja");
      el.innerHTML = fillYears(en ? el.getAttribute("data-en") : (ja === null ? el.innerHTML : ja));
    });
    $$("[data-en-aria]").forEach(function (el) {
      var v = en ? el.getAttribute("data-en-aria") : el.getAttribute("data-ja-aria");
      if (v) el.setAttribute("aria-label", fillYears(v));
    });
    $$("[data-en-title]").forEach(function (el) {
      var v = en ? el.getAttribute("data-en-title") : el.getAttribute("data-ja-title");
      if (v) el.setAttribute("title", fillYears(v));
    });
    /* 2026-12-21：経歴年数・西暦を DOM にも一貫して反映（公式サイト js/app.js と同じ data-exp-years / data-current-year） */
    $$("[data-exp-years]").forEach(function (el) {
      el.setAttribute("data-exp-years", String(expYears()));
    });
    $$("[data-current-year]").forEach(function (el) {
      el.setAttribute("data-current-year", String(currentYear()));
    });
    /* 2026-12-24 P1-6：Amazon 著者ページは言語で分ける（JA は Amazon.co.jp、EN は Amazon.com） */
    $$("a[data-amz-author]").forEach(function (a) {
      var authorUrl = en
        ? "https://www.amazon.com/author/levelupk"
        : "https://www.amazon.co.jp/Level-Up-K-with-MiAe-Ssem/e/B0HT68H9H9/";
      if (a.getAttribute("href") !== authorUrl) a.setAttribute("href", authorUrl);
    });
    /* 2026-12-25：購入リンクを言語で分ける（公式サイト js/app.js と同じ data-href-ja / data-href-en）
       450장 입문편 영어판：JA は Amazon.co.jp、EN は Amazon.com */
    $$("[data-href-ja], [data-href-en]").forEach(function (el) {
      var href = el.getAttribute(en ? "data-href-en" : "data-href-ja");
      if (href && el.getAttribute("href") !== href) el.setAttribute("href", href);
    });
    /* 2026-12-14：ことば・ぬりえブック紹介動画（言語ごとに動画IDを差し替え） */
    $$("[data-video-ja], [data-video-en]").forEach(function (el) {
      var id = el.getAttribute(en ? "data-video-en" : "data-video-ja");
      if (!id) return;
      if (el.tagName === "IFRAME") {
        var vsrc = "https://www.youtube.com/embed/" + id + "?rel=0";
        if (el.getAttribute("src") !== vsrc) el.setAttribute("src", vsrc);
      } else if (el.tagName === "A") {
        var vhref = "https://youtu.be/" + id;
        if (el.getAttribute("href") !== vhref) el.setAttribute("href", vhref);
      }
    });
    if (els.title) els.title.textContent = en
      ? "Level Up K with MiAe Ssem | Korean, made more fun"
      : "Level Up K with MiAe Ssem｜韓国語が、もっと楽しくなる。";
    if (els.desc) els.desc.setAttribute("content", en
      ? "Level Up K with MiAe Ssem: the Sebome Korean Class in Koriyama, online lessons, original books, a 1-minute level test and a 12-lesson travel Korean studio — in one app."
      : "セボメ韓国語教室・オンラインレッスン・オリジナル教材・1分レベルテスト・旅の韓国語12課スタジオをひとつにした Level Up K with MiAe Ssem のアプリ。");
    $$(".lang button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false");
    });
    store(STORE_KEY, lang);
    /* 2026-12-21：?lang= 付きで開いたあとアプリ内で言語を切り替えたら、URL の値も合わせる */
    try {
      var u = new URL(location.href);
      if (u.searchParams.has("lang") && u.searchParams.get("lang") !== lang) {
        u.searchParams.set("lang", lang);
        history.replaceState(null, "", u.pathname + u.search + u.hash);
      }
    } catch (e) {}
    /* アプリの言語を変えたら、両ツールもその言語に合わせる */
    state.toolLang = { "level-test": null, travel: null };
    $$(".toollang button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-tool-lang") === lang ? "true" : "false");
    });
    if (!opts || !opts.skipTool) syncToolLang();
    renderTitle();
    if (els.installBtn) refreshInstallUI();
    renderCalc();
    /* 2026-12-14：自動翻訳よけ。言語を切り替えたあとのテキストに固有名詞を包み直す */
    pnApply(document.body);
  }

  /* ---------------- analytics (GA4) ---------------- */
  /* ホームページ（js/app.js の trackView）と同じ考え方。
     ・ルート（#/home / #/study / #/classroom / #/books / #/contact）が変わったら page_view を送る。
     ・page_location には location.search（?lang= や utm_*）をそのまま残し、#/ルート を付ける。
     ・初回の home はページロード時に GA4 拡張計測が送る自動 page_view（location.href＝?lang=・utm_* 込み）
       が数えるので、ここでは重ねて送らない。
     ・ツール（#/level-test・#/travel）は iframe の中の level-test.html・travel-studio/index.html が
       それぞれ自分の GA4 タグで page_view を送るので、ここでは重ねて送らない。 */
  var GA_MEASUREMENT_ID = "G-DQSEK3SPGJ";
  var BRAND = "Level Up K with MiAe Ssem";
  var lastTrackedRoute = null;
  var lastTrackedAt = 0;
  var firstRoute = true;

  function trackView(route) {
    if (typeof window.gtag !== "function") return;
    var r = ROUTES[route];
    if (!r) return;

    if (firstRoute) {
      firstRoute = false;
      if (route === "home") return;
    }

    /* ツール（#/level-test・#/travel）は iframe の中の各ページが自分の GA4 タグで page_view を送る */
    if (r.tool) return;

    var now = Date.now();
    if (route === lastTrackedRoute && now - lastTrackedAt < 1500) return;
    lastTrackedRoute = route;
    lastTrackedAt = now;

    /* page_title は表示言語に関係なく日本語で固定する（同じ画面が言語ごとに
       別の行へ分かれないようにするため）。表示言語は content_language で送る。 */
    var label = (r.title && r.title.ja) || route;
    var path = location.pathname + (location.search || "") + "#/" + route;
    window.gtag("event", "page_view", {
      send_to: GA_MEASUREMENT_ID,
      page_location: location.origin + path,
      page_title: label + "｜" + BRAND,
      section: route,
      /* GA4 の予約パラメータ「language」は送れないため content_language にする */
      content_language: state.lang
    });
  }

  /* ---------------- ルート ---------------- */
  function parseHash() {
    var raw = (location.hash || "").replace(/^#\/?/, "");
    if (!raw) return "home";
    var clean = raw.split("?")[0].replace(/\/$/, "");
    if (ROUTES[clean]) return clean;
    if (LEGACY[clean]) return LEGACY[clean];
    return "home";
  }

  function navigate(route, opts) {
    if (!ROUTES[route]) route = "home";
    var hash = "#/" + route;
    if (opts && opts.replace) {
      history.replaceState(null, "", hash);
      render(route);
    } else if (location.hash === hash) {
      render(route);
    } else {
      location.hash = hash;
    }
  }

  function renderTitle() {
    if (!els.appbarTitle) return;
    var r = ROUTES[state.route];
    els.appbarTitle.textContent = r ? r.title[state.lang] : "";
  }

  var loadedTools = {};

  function ensureTool(route) {
    var r = ROUTES[route];
    if (!r || !r.tool) return;
    var sec = els.routes[route];
    var frame = $("iframe", sec);
    if (!frame) return;
    if (!frame.getAttribute("src") && !frame.getAttribute("srcdoc")) {
      var embed = frame.getAttribute("data-embed");
      if (embed && window.LUK_EMBEDS && window.LUK_EMBEDS[r.tool]) {
        /* 単体プレビュー：HTML をそのまま埋め込む */
        frame.setAttribute("srcdoc", window.LUK_EMBEDS[r.tool]);
      } else {
        var src = frame.getAttribute("data-src");
        /* アプリ内表示モード（?embed=1）で開く：スタジオ側のヘッダー・言語トグルを隠す */
        if (src && src.indexOf("embed=1") < 0) {
          src += (src.indexOf("?") < 0 ? "?" : "&") + "embed=1";
        }
        if (src) frame.setAttribute("src", src);
      }
    }
    loadedTools[r.tool] = true;
    var loading = $(".tool__loading", sec);
    if (loading && frame.getAttribute("data-loaded") === "1") loading.hidden = true;
  }

  function render(route) {
    if (!ROUTES[route]) route = "home";
    state.route = route;
    var r = ROUTES[route];
    Object.keys(els.routes).forEach(function (k) {
      els.routes[k].classList.toggle("is-active", k === route);
    });

    var isTool = !!r.tool;
    document.body.classList.toggle("is-tool", isTool);
    if (els.appbarBrand) els.appbarBrand.hidden = isTool;
    if (els.appbarBack) els.appbarBack.hidden = !isTool;
    if (els.appbarTitle) els.appbarTitle.hidden = !isTool;
    if (els.lang) els.lang.hidden = isTool;
    if (els.toolLangTest) els.toolLangTest.hidden = r.tool !== "level-test";
    if (els.toolLangTravel) els.toolLangTravel.hidden = r.tool !== "travel";

    $$(".tabbar button").forEach(function (b) {
      if (b.getAttribute("data-tab") === r.tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

    renderTitle();
    if (isTool) ensureTool(route);
    if (els.main) els.main.scrollTop = 0;
    if (!isTool) pauseTools(route);

    /* #/classroom?to=online のような指定で、その節まで移動する */
    var jump = /[?&]to=([\w-]+)/.exec(location.hash || "");
    if (jump && !isTool) {
      /* 講師プロフィールへの指定は、その人のパネルを開いてから移動する */
      if (jump[1] === "profile-miae" || jump[1] === "profile-dong") {
        showInstructor(jump[1] === "profile-dong" ? "dong" : "miae");
      }
      var el = document.getElementById(jump[1]);
      if (el) setTimeout(function () { el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    }

    trackView(route);
  }

  function pauseTools(exceptRoute) {
    Object.keys(els.routes).forEach(function (k) {
      var r = ROUTES[k];
      if (!r.tool || k === exceptRoute) return;
      var frame = $("iframe", els.routes[k]);
      if (!frame) return;
      try {
        var doc = frame.contentDocument;
        if (!doc) return;
        $$("audio", doc).forEach(function (a) { if (!a.paused) a.pause(); });
      } catch (e) { /* クロスオリジン時は何もしない */ }
    });
  }

  /* ---------------- ツール言語の同期 ---------------- */
  function syncToolLang() {
    Object.keys(ROUTES).forEach(function (k) {
      var r = ROUTES[k];
      if (!r.tool) return;
      var frame = $("iframe", els.routes[k]);
      if (!frame || !frame.getAttribute("src")) return;
      var lang = state.toolLang[r.tool] || state.lang;
      setToolLang(r.tool, lang);
    });
  }

  function setToolLang(tool, lang) {
    state.toolLang[tool] = lang;
    $$(".toollang button").forEach(function (b) {
      if (b.getAttribute("data-for") === tool) {
        b.setAttribute("aria-pressed", b.getAttribute("data-tool-lang") === lang ? "true" : "false");
      }
    });
    var route = tool === "travel" ? "travel" : "level-test";
    var frame = $("iframe", els.routes[route]);
    if (!frame) return;
    var selector = '.lang__btn[data-lang="' + lang + '"], .lang-btn[data-lang="' + lang + '"]';
    try {
      var doc = frame.contentDocument;
      var btn = doc && doc.querySelector(selector);
      if (btn) {
        btn.click();
        return;
      }
    } catch (e) { /* クロスオリジン時は postMessage で依頼 */ }
    try {
      frame.contentWindow.postMessage({ type: "luk-setlang", lang: lang }, "*");
    } catch (e) { /* noop */ }
  }

  /* ---------------- 教材の音声ポータル等リンク ---------------- */
  function openExternal(url) {
    var w = window.open(url, "_blank", "noopener");
    if (!w) location.href = url;
  }

  /* ---------------- 割引計算 ---------------- */
  var CALC = {
    youji: { group: 4500, pair: 6000, one: 8000 },
    sho1: { group: 5500, pair: 7000, one: 10000 },
    sho2: { group: 6000, pair: 8000, one: 11000 },
    chu: { group: 7000, pair: 9000, one: 12000 },
    adultFace: { group: 8000, pair: 10000, one: 14000 },
    adultOnline: { group: 4000, pair: 6000, one: 10000 }
  };
  var calcState = { course: "youji", plan: "group", events: 0, church: false, family: false };

  function yen(n) { return "¥" + n.toLocaleString("en-US"); }

  function renderCalc() {
    if (!els.calcOut) return;
    var row = CALC[calcState.course];
    var online = calcState.course === "adultOnline";
    var base = row[calcState.plan];
    var raw = online ? 0 : calcState.events * 500 + (calcState.church ? 1000 : 0) + (calcState.family ? 1000 : 0);
    var off = Math.min(3000, raw);
    var price = Math.max(0, base - off);
    /* 2026-12-14：オンラインは教会割引がないので、割引の項目を隠して金額をそのまま出す */
    if (els.calcEventField) els.calcEventField.hidden = online;
    if (els.calcOtherField) els.calcOtherField.hidden = online;
    els.calcPrice.innerHTML = yen(price) + ' <small data-x="unit">' +
      (state.lang === "en" ? "/ month" : "／月") + "</small>";
    els.calcWas.textContent = online
      ? (state.lang === "en" ? "Monthly for three lessons, tax included" : "月額・月3回（税込）")
      : (state.lang === "en"
        ? "Standard " + yen(base) + " (tax incl.)"
        : "通常 " + yen(base) + "（税込）");
    els.calcOff.textContent = off > 0
      ? (state.lang === "en" ? "−" + yen(off).slice(1) + " off" : "−" + yen(off).slice(1) + " 割引")
      : (state.lang === "en" ? "No discount" : "割引なし");
    if (els.calcNote) {
      els.calcNote.textContent = online
        ? (state.lang === "en"
          ? "※ Online classes have no church discount. Monthly for three lessons, 75 min."
          : "※ オンラインクラスに教会割引はありません。75分・月3回。")
        : (state.lang === "en"
          ? "※ The event discount applies once: one event or both (not added together). Group, pair and 1:1 all receive the same discount (up to ¥3,000)."
          : "※ イベント割引は1回・2回のどちらか一方のみ適用されます。グループ・ペア・1:1 いずれも同じ割引が適用されます（最大 −3,000円）。");
    }
  }

  /* ---------------- インストール ---------------- */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function refreshInstallUI() {
    var installed = isStandalone();
    if (els.installCard) els.installCard.hidden = installed;
    if (els.installBtn) els.installBtn.textContent = deferredPrompt
      ? (state.lang === "en" ? "Install this app" : "このアプリをインストール")
      : (state.lang === "en" ? "How to add to your home screen" : "ホーム画面への追加方法");
  }
  function openInstallSheet() {
    if (!els.sheet) return;
    els.sheet.classList.add("is-open");
    els.sheet.setAttribute("aria-hidden", "false");
    var first = $(".sheet__close", els.sheet);
    if (first) first.focus();
  }
  function closeSheet() {
    if (!els.sheet) return;
    els.sheet.classList.remove("is-open");
    els.sheet.setAttribute("aria-hidden", "true");
  }

  /* ---------------- 初期化 ---------------- */
  function init() {
    els.main = $("#main");
    els.appbarBrand = $(".appbar__brand");
    els.appbarBack = $(".appbar__back");
    els.appbarTitle = $(".appbar__title");
    els.lang = $(".lang");
    els.toolLangTest = $('#toollang-test');
    els.toolLangTravel = $('#toollang-travel');
    els.toast = $("#toast");
    els.sheet = $("#installSheet");
    els.installCard = $("#installCard");
    els.installBtn = $("#installBtn");
    els.title = document.querySelector("title");
    els.desc = $('meta[name="description"]');
    els.calcOut = $("#calcOut");
    els.calcPrice = $("#calcPrice");
    els.calcWas = $("#calcWas");
    els.calcOff = $("#calcOff");
    els.calcNote = $("#calcNote");
    els.calcEventField = $("#calcEventField");
    els.calcOtherField = $("#calcOtherField");

    els.routes = {};
    $$(".route").forEach(function (sec) { els.routes[sec.getAttribute("data-route")] = sec; });

    snapshotJa();
    state.lang = detectLang();
    applyLang(state.lang, { skipTool: true });

    render(parseHash());

    /* タブ */
    $$(".tabbar button").forEach(function (b) {
      b.addEventListener("click", function () {
        navigate(b.getAttribute("data-tab"));
      });
    });

    /* 戻る */
    if (els.appbarBack) {
      els.appbarBack.addEventListener("click", function () {
        if (history.length > 1) history.back();
        else navigate("study");
      });
    }

    /* 言語 */
    $$(".lang button").forEach(function (b) {
      b.addEventListener("click", function () { applyLang(b.getAttribute("data-lang")); });
    });
    $$(".toollang button").forEach(function (b) {
      b.addEventListener("click", function () {
        var tool = b.getAttribute("data-for");
        var lang = b.getAttribute("data-tool-lang");
        state.toolLang[tool] = lang;
        $$(".toollang button").forEach(function (x) {
          if (x.getAttribute("data-for") === tool) {
            x.setAttribute("aria-pressed", x.getAttribute("data-tool-lang") === lang ? "true" : "false");
          }
        });
        setToolLang(tool, lang);
      });
    });

    /* ハッシュ */
    window.addEventListener("hashchange", function () { render(parseHash()); });

    /* iframe ロード */
    $$("iframe.tool__frame").forEach(function (frame) {
      frame.addEventListener("load", function () {
        var started = frame.getAttribute("src") || frame.getAttribute("srcdoc");
        if (!started || started === "about:blank") return;
        frame.setAttribute("data-loaded", "1");
        var sec = frame.closest(".route");
        var loading = sec && $(".tool__loading", sec);
        if (loading) loading.hidden = true;
        var tool = frame.getAttribute("data-tool");
        if (tool) setToolLang(tool, state.toolLang[tool] || state.lang);
      });
    });

    /* 子フレームからのメッセージ */
    window.addEventListener("message", function (e) {
      var d = e.data;
      if (!d || typeof d !== "object") return;
      if (d.type === "luk-navigate" && typeof d.hash === "string") {
        /* 2026-12-24 P1-4：レベルテスト結果からの #/classroom?to=online のような ?to= と、
           テストの言語（?lang=ja|en）を保ったままアプリ内を移動する */
        if (d.lang && (d.lang === "en" || d.lang === "ja") && d.lang !== state.lang) {
          applyLang(d.lang, { skipTool: true });
        }
        var h = d.hash.charAt(0) === "#" ? d.hash : "#" + d.hash;
        var q = h.indexOf("?") >= 0 ? h.slice(h.indexOf("?")) : "";
        var clean = h.replace(/^#\/?/, "").split("?")[0];
        var route = ROUTES[clean] ? clean : (LEGACY[clean] || "home");
        var target = "#/" + route + q;
        if ((location.hash || "") === target) render(route);
        else location.hash = target;
      } else if (d.type === "luk-ready") {
        if (d.tool) setToolLang(d.tool, state.toolLang[d.tool] || state.lang);
      }
    });

    /* ページ内スクロール（サブナビ） */
    $$("[data-scroll]").forEach(function (b) {
      b.addEventListener("click", function () {
        var target = document.getElementById(b.getAttribute("data-scroll"));
        if (!target) return;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    /* 講師2名のカード（写真・名前・プロフィールボタン）→ その人のプロフィールへ移動 */
    $$(".duo__card[data-who]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        var who = b.getAttribute("data-who");
        var id = INSTRUCTORS[who];
        if (!id) return;
        e.preventDefault();   /* 同じ人をもう一度押しても移動するよう、自分で履歴を積む */
        var target = "#/home?to=" + id;
        if ((location.hash || "") !== target) {
          try { history.pushState(null, "", target); } catch (err) { location.hash = target; }
        }
        showInstructor(who, { scroll: true });
      });
      b.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        var who = b.getAttribute("data-who") === "miae" ? "dong" : "miae";
        e.preventDefault();
        showInstructor(who, { hash: true });
        var next = $('.duo__card[data-who="' + who + '"]');
        if (next) next.focus();
      });
    });

    /* コピー */
    $$("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        var text = b.getAttribute("data-copy");
        var done = function () {
          toast(state.lang === "en" ? "Copied: " + text : "コピーしました：" + text);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { toast(text); });
        } else {
          var ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); done(); } catch (err) { toast(text); }
          document.body.removeChild(ta);
        }
      });
    });

    /* 計算機 */
    $$("[data-calc-course]").forEach(function (b) {
      b.addEventListener("click", function () {
        calcState.course = b.getAttribute("data-calc-course");
        $$("[data-calc-course]").forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        renderCalc();
      });
    });
    $$("[data-calc-plan]").forEach(function (b) {
      b.addEventListener("click", function () {
        calcState.plan = b.getAttribute("data-calc-plan");
        $$("[data-calc-plan]").forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        renderCalc();
      });
    });
    $$("[data-calc-event]").forEach(function (b) {
      b.addEventListener("click", function () {
        calcState.events = parseInt(b.getAttribute("data-calc-event"), 10) || 0;
        $$("[data-calc-event]").forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        renderCalc();
      });
    });
    if ($("#calcChurch")) $("#calcChurch").addEventListener("change", function (e) {
      calcState.church = e.target.checked; renderCalc();
    });
    if ($("#calcFamily")) $("#calcFamily").addEventListener("change", function (e) {
      calcState.family = e.target.checked; renderCalc();
    });
    renderCalc();

    /* インストール */
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredPrompt = e;
      refreshInstallUI();
    });
    window.addEventListener("appinstalled", function () {
      deferredPrompt = null;
      refreshInstallUI();
      toast(state.lang === "en" ? "Added to your home screen." : "ホーム画面に追加しました。");
    });
    if (els.installBtn) {
      els.installBtn.addEventListener("click", function () {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function () { deferredPrompt = null; refreshInstallUI(); });
        } else {
          openInstallSheet();
        }
      });
    }
    if (els.sheet) {
      els.sheet.addEventListener("click", function (e) {
        if (e.target === els.sheet || e.target.closest("[data-sheet-close]")) closeSheet();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && els.sheet.classList.contains("is-open")) closeSheet();
      });
    }
    if (isIOS()) {
      var ios = $("#installIos");
      if (ios) ios.hidden = false;
    }
    refreshInstallUI();

    /* オンライン / オフライン */
    var setOnline = function () {
      if (!els.offlineBanner) return;
      els.offlineBanner.hidden = navigator.onLine;
    };
    els.offlineBanner = $("#offlineBanner");
    window.addEventListener("online", setOnline);
    window.addEventListener("offline", setOnline);
    setOnline();

    /* Service Worker */
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(function () { /* noop */ });
      });
    }

    var ver = $("#appVersion");
    if (ver) ver.textContent = "v" + APP_VERSION;

    /* 2026-12-21：ページを開いたまま年を越しても、経歴年数・西暦を新しい年に切り替える（1分ごとに確認） */
    var lastYear = currentYear();
    setInterval(function () {
      if (currentYear() === lastYear) return;
      lastYear = currentYear();
      applyLang(state.lang, { skipTool: true });
    }, 60000);

    /* 外部リンクは新しいタブで */
    $$('a[data-ext]').forEach(function (a) {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
