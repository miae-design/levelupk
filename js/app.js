/* =========================================================
   Level Up K with MiAe Ssem — app.js
   ---------------------------------------------------------
   ★ 음원 비밀번호는 아래 CONFIG.audioPassword 에서 관리합니다.
   ========================================================= */
(function () {
  "use strict";

  var CONFIG = {
    /* 2026-12-24 P1-5：パスワード制の音声ポータルを廃止し、#audio は教材別のQR音声ページ一覧に変更。
       旧ゲートのパスワード・サンプル曲は使わない（下の tracks は互換のため残置）。 */
    audioPassword: "",
    /* 결제: Stripe/STORES 결제 링크와 QR 이미지 */
    checkoutUrl: "",   /* 예: "https://buy.stripe.com/xxxx" 또는 STORES 상품 URL */
    checkoutQr: "",    /* 예: "assets/payment-qr.png" */
    /* 2026-12-11 修正：
       - 実在する音声だけを再生対象にする（lesson01〜03.mp3 は 404 だった）
       - 未公開の課は comingSoon:true にして、リクエストを出さずに「準備中」と表示する
       - 制作用の「（プレーヤーの動作確認用）」というラベルを外す */
    tracks: [
      {
        src: "audio/sample.wav",
        sample: true,
        title: {
          ja: "サンプル音声",
          en: "Sample audio",
          ko: "샘플 음원"
        }
      },
      { comingSoon: true, title: { ja: "第1課（準備中）", en: "Lesson 1 (coming soon)", ko: "제1과 (준비 중)" } },
      { comingSoon: true, title: { ja: "第2課（準備中）", en: "Lesson 2 (coming soon)", ko: "제2과 (준비 중)" } },
      { comingSoon: true, title: { ja: "第3課（準備中）", en: "Lesson 3 (coming soon)", ko: "제3과 (준비 중)" } }
    ]
  };

  var LANG_KEY = "levelupk_lang";
  var SPLASH_KEY = "levelupk_splash_seen";
  var AUDIO_KEY = "levelupk_audio_ok_2027";
  var VIEWS = ["home", "books", "audio", "audio-help", "sebome", "sebome-fees", "sebome-adult", "online", "profile", "profile-dong"];

  /* 2026-12-14：教材画面（#books）の中のカードへ直接リンクされたとき（例：#diary-vol1 /
     #diary-adv1 / #travel-studio / #wordbook）、home に戻さずに教材画面を開いて
     そのカードまで移動する。 */
  var SECTION_VIEWS = {
    "travel-studio": "books",
    "seoul-stroll": "books",
    "diary-adv1": "books",
    "diary-vol1": "books",
    "wordbook": "books",
    "wordcards": "books"
  };

  var lang = "ja";
  var currentTrack = -1;

  /* ---------- helpers ---------- */
  function lookup(dict, key) {
    return key.split(".").reduce(function (obj, part) {
      return obj && obj[part] !== undefined ? obj[part] : undefined;
    }, dict || {});
  }

  function t(key) {
    var dict = (window.I18N && window.I18N[lang]) || {};
    return lookup(dict, key);
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function safeGet(store, key) {
    try { return store.getItem(key); } catch (e) { return null; }
  }
  function safeSet(store, key, value) {
    try { store.setItem(key, value); } catch (e) {}
  }

  /* 2026-12-21：経歴年数・西暦を「いまの年」から自動計算する
     - 経歴年数 = 西暦 − 2011（例：2026年 → 15年、2027年 → 16年）
     - i18n 文の {years} / {year} を置き換え、data-exp-years / data-current-year にも値を入れる */
  var EXP_START_YEAR = 2011;
  function expYears() {
    return Math.max(1, new Date().getFullYear() - EXP_START_YEAR);
  }
  function fillYears(value) {
    if (typeof value !== "string") return value;
    return value
      .replace(/\{years\}/g, String(expYears()))
      .replace(/\{year\}/g, String(new Date().getFullYear()));
  }

  /* ---------- 自動翻訳よけ（固有名詞） 2026-12-14 ----------
     ブラウザの自動翻訳（Chrome / Google 翻訳 / Safari）が、教室名・ブランド名・
     先生の名前まで訳してしまわないように、画面上のテキストノードのうち
     固有名詞だけを <x-np class="notranslate" translate="no"> で包む。
     ・span ではなく x-np を使うのは、「.card__tags span」「.appbar__brand span」の
       ような既存の子孫セレクタに当たらないようにするため（表示は CSS で inline を明示）。
     ・textContent を innerHTML で置き換えるのではなく、テキストノードを分割するだけなので、
       すでにある要素・イベント・CSS には触れない。
     ・言語を切り替えたときは、先に自分の包みを外してから包み直す（二重包みの防止）。 */
  var PN_TERMS = [
    /* ブランド */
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
    /* 教室名 */
    "Sebome Korean Classroom",
    "Sebome Korean Class",
    "Sebome",
    "セボメ韓国語教室",
    "セボメ",
    "새봄에 한국어 교실",
    "새봄에",
    /* 先生の名前 */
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
    /* 教室名・会場・クラス名 */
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
    /* その他のサービス名 */
    "funSTEP",
    "STORES",
    "LINE"
  ];

  var PN_RULES = PN_TERMS.map(function (term) {
    var body = term.split(/[\s\u00a0]+/).map(function (part) {
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("[\\s\\u00a0]+");
    return {
      re: new RegExp(body, "g"),
      /* 英字を含む語は前後が英数字なら別の語の一部とみなす（ONLINE の中の LINE など） */
      latin: /[A-Za-z]/.test(term)
    };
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
    /* 同じ位置から始まるものは長いほうを優先（「Level Up K」より「Level Up K with MiAe Ssem」） */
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

  /* ---------- ホリデー／年末の帯（2026-12-15） ----------
     期間の判定は index.html の head だけで持つ（window.LK_HOLIDAY.phaseFor）。
     ここは表示・文言の差し替えだけを担う。アニメーションは使わない。 */
  function holidayPhaseNow() {
    var api = window.LK_HOLIDAY;
    if (api && typeof api.phaseFor === "function") return api.phaseFor(Date.now());
    return document.documentElement.getAttribute("data-holiday") || "off";
  }

  function applyHoliday() {
    var root = document.documentElement;
    var state = holidayPhaseNow();
    if (root.getAttribute("data-holiday") !== state) root.setAttribute("data-holiday", state);
    var ribbon = document.getElementById("holiday-ribbon");
    if (!ribbon) return;
    if (state === "off") { ribbon.hidden = true; return; }
    ribbon.hidden = false;
    var suffix = state === "b" ? "B" : "A";
    var title = document.getElementById("holiday-title");
    var sub = document.getElementById("holiday-sub");
    var cta = document.getElementById("holiday-cta");
    var titleText = t("holiday.title" + suffix);
    var subText = t("holiday.sub" + suffix);
    var ctaText = t("holiday.cta");
    if (title && typeof titleText === "string") title.textContent = titleText;
    if (sub && typeof subText === "string") sub.textContent = subText;
    if (cta && typeof ctaText === "string") cta.textContent = ctaText;
  }

  /* ---------- メニューカードの高さそろえ（2026-12-21） ----------
     3つのメニューカードはタグの数が違う（1枚目は4つ）ため、狭い幅ではタグだけが
     2〜3行になり、説明文の位置がずれる。デスクトップ（1001px〜）は3列1行、
     タブレット（761〜1000px）は2列の横並びになるので、いちばん高いタグ欄に
     合わせて高さをそろえ、説明文・ボタンの位置を横一列で合わせる。
     スマートフォン（〜760px）の1列表示では、そろえず自然な高さのままにする。 */
  function balanceCards() {
    var cards = $$(".cards > .card:not(.card-duo)");
    if (!cards.length) return;
    var boxes = [];
    cards.forEach(function (c) {
      var tags = $(".card__tags", c);
      if (tags) { tags.style.minHeight = ""; boxes.push(tags); }
    });
    if (!boxes.length) return;
    var sideBySide = window.matchMedia ? window.matchMedia("(min-width: 761px)").matches : window.innerWidth >= 761;
    if (!sideBySide) return;
    if (!cards[0].offsetParent) return;
    var max = 0;
    boxes.forEach(function (tags) {
      var h = Math.ceil(tags.getBoundingClientRect().height);
      if (h > max) max = h;
    });
    if (max > 0) boxes.forEach(function (tags) { tags.style.minHeight = max + "px"; });
  }

  /* ---------- 2026-12-23：新セクションのDOM仕上げ ---------- */
  /* デジタル教材FAQの回答（peek.fa6）の中の LINE ID とメールアドレスを、
     textContent のままDOMノードで安全にリンク化する（innerHTMLは使わない）。
     言語を切り替えるたびに data-i18n が textContent を入れ直すので、
     そのつど呼び直す。 */
  function enhancePeekContactLinks() {
    var el = document.querySelector('.pfaq__a[data-i18n="peek.fa6"]');
    if (!el) return;
    var text = el.textContent || "";
    var tokens = [
      { find: "@256venqk", href: "https://line.me/R/ti/p/@256venqk", external: true },
      { find: "levelupk.ssem@gmail.com", href: "mailto:levelupk.ssem@gmail.com", external: false }
    ];
    var frag = document.createDocumentFragment();
    var pos = 0;
    while (pos < text.length) {
      var best = -1;
      var hit = null;
      tokens.forEach(function (tk) {
        var i = text.indexOf(tk.find, pos);
        if (i !== -1 && (best === -1 || i < best)) { best = i; hit = tk; }
      });
      if (best === -1 || !hit) break;
      if (best > pos) frag.appendChild(document.createTextNode(text.slice(pos, best)));
      var a = document.createElement("a");
      a.setAttribute("href", hit.href);
      a.textContent = hit.find;
      if (hit.external) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); }
      frag.appendChild(a);
      pos = best + hit.find.length;
    }
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    el.textContent = "";
    el.appendChild(frag);
  }

  /* ギャラリーのボタン名を「キャプション＋拡大」の1つにそろえ、
     中のキャプション・拡大バッジの重複読み上げを防ぐ。 */
  function syncGalleryAria() {
    var zoom = t("peek.zoom");
    var openParen = document.documentElement.lang === "en" ? " (" : "（";
    var closeParen = document.documentElement.lang === "en" ? ")" : "）";
    $$(".pgallery__btn").forEach(function (btn) {
      var cap = btn.querySelector(".pgallery__cap");
      var zoomEl = btn.querySelector(".pgallery__zoom");
      if (zoomEl) zoomEl.setAttribute("aria-hidden", "true");
      if (cap) {
        cap.setAttribute("aria-hidden", "true");
        var label = (cap.textContent || "").trim();
        if (typeof zoom === "string" && zoom) {
          label = label ? label + openParen + zoom + closeParen : zoom;
        }
        btn.setAttribute("aria-label", label);
      }
    });
  }

  /* モバイル（<=700px）のFAQ「残りの質問を見る」トグル。
     表示・非表示はCSSのメディアクエリ側で切り替える（デスクトップは常に全件表示）。 */
  function initPeekFaqMore() {
    var btn = document.getElementById("peek-faq-more");
    var list = document.getElementById("peek-faq-list");
    if (!btn || !list) return;
    btn.addEventListener("click", function () {
      var next = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", next ? "true" : "false");
      list.classList.toggle("is-expanded", next);
    });
  }

  /* ---------- language ---------- */
  function normalizeLang(value) {
    if (value === "en" || value === "ko" || value === "ja") return value;
    return "ja";
  }

  function applyLang(next, opts) {
    lang = normalizeLang(next);
    var dict = window.I18N[lang];
    if (!dict) return;

    document.documentElement.lang = lang;

    $$("[data-i18n]").forEach(function (el) {
      var value = t(el.getAttribute("data-i18n"));
      if (typeof value === "string") el.textContent = fillYears(value);
    });

    /* 2026-12-21：経歴年数・西暦を DOM にも一貫して反映（data-exp-years / data-current-year） */
    $$("[data-exp-years]").forEach(function (el) {
      el.setAttribute("data-exp-years", String(expYears()));
    });
    $$("[data-current-year]").forEach(function (el) {
      el.setAttribute("data-current-year", String(new Date().getFullYear()));
    });

    $$("[data-i18n-placeholder]").forEach(function (el) {
      var value = t(el.getAttribute("data-i18n-placeholder"));
      if (typeof value === "string") el.setAttribute("placeholder", value);
    });

    $$("[data-i18n-alt]").forEach(function (el) {
      var value = t(el.getAttribute("data-i18n-alt"));
      if (typeof value === "string") el.setAttribute("alt", value);
    });

    /* 2026-12-26：aria-label も言語に合わせる（教材画面の学びコンテンツ：バッジ・クイズ・比較表・アンカー） */
    $$("[data-i18n-aria-label]").forEach(function (el) {
      var value = t(el.getAttribute("data-i18n-aria-label"));
      if (typeof value === "string") el.setAttribute("aria-label", value);
    });

    /* 2026-12-23：新セクションのDOM仕上げ（問い合わせ先のリンク化・ギャラリーのアクセシブルネーム） */
    enhancePeekContactLinks();
    syncGalleryAria();

    /* 2026-12-26：ミニクイズの判定文も、いまの言語で入れ直す */
    refreshMiniQuiz();

    /* 言語ごとに差し替える画像（表紙など）: data-src-ja / data-src-en / data-src-ko */
    $$("[data-src-ja], [data-src-en], [data-src-ko]").forEach(function (el) {
      var src = el.getAttribute("data-src-" + lang) || el.getAttribute("data-src-ja");
      if (src && el.getAttribute("src") !== src) el.setAttribute("src", src);
    });

    /* 2026-12-24 P1-5：音声ページ一覧（#audio）のリンクを言語ごとに差し替える（diary.html?lang=en など） */
    $$("[data-href-ja], [data-href-en], [data-href-ko]").forEach(function (el) {
      var href = el.getAttribute("data-href-" + lang) || el.getAttribute("data-href-ja");
      if (href && el.getAttribute("href") !== href) el.setAttribute("href", href);
    });

    /* 2026-12-24 P1-6：Amazon 著者ページは言語で分ける（JA・KO は Amazon.co.jp、EN は Amazon.com） */
    $$("a[data-amz-author]").forEach(function (a) {
      var authorUrl = lang === "en"
        ? "https://www.amazon.com/author/levelupk"
        : "https://www.amazon.co.jp/Level-Up-K-with-MiAe-Ssem/e/B0HT68H9H9/";
      if (a.getAttribute("href") !== authorUrl) a.setAttribute("href", authorUrl);
    });

    /* 2026-12-14：こどば・ぬりえブックの紹介動画。data-video-ja / -en / -ko に YouTube の動画IDを入れると、
       言語に合わせて iframe の src かリンクの href を差し替える */
    $$("[data-video-ja], [data-video-en], [data-video-ko]").forEach(function (el) {
      var id = el.getAttribute("data-video-" + lang) || el.getAttribute("data-video-ja");
      if (!id) return;
      if (el.tagName === "IFRAME") {
        var vsrc = "https://www.youtube.com/embed/" + id + "?rel=0";
        if (el.getAttribute("src") !== vsrc) el.setAttribute("src", vsrc);
      } else if (el.tagName === "A") {
        var vhref = "https://youtu.be/" + id;
        if (el.getAttribute("href") !== vhref) el.setAttribute("href", vhref);
      }
    });

    if (dict.meta) {
      document.title = dict.meta.title;
      var desc = $('meta[name="description"]');
      if (desc) desc.setAttribute("content", dict.meta.desc);
    }

    $$(".lang__btn").forEach(function (btn) {
      var active = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    /* 2026-12-11：レベルテストは、いま選んでいる言語で開く（?lang=ja|en|ko）
       2026-12-21：旅の韓国語会話スタジオと学習アプリのリンクにも ?lang= を付ける。
       - レベルテストは ja / en / ko
       - 旅の韓国語会話スタジオ・学習アプリは ja / en のみ対応（ko のときは ja で開く）
       ヘッダー・教材カード・「学習アプリを開く」など、該当リンクすべてが対象。 */
    function setAppLangHref(a, code) {
      var href = a.getAttribute("href") || "";
      var hashAt = href.indexOf("#");
      var hash = hashAt !== -1 ? href.slice(hashAt) : "";
      var base = (hashAt !== -1 ? href.slice(0, hashAt) : href).split("?")[0];
      a.setAttribute("href", base + "?lang=" + code + hash);
      a.setAttribute("hreflang", code);
    }
    /* 2026-12-23：プライバシーポリシーは、いま表示している言語のまま開く */
    $$('a[href*="privacy.html"]').forEach(function (a) {
      var base = (a.getAttribute("href") || "").split("?")[0];
      if (base) a.setAttribute("href", base + "?lang=" + lang);
    });
    var subAppLang = lang === "en" ? "en" : "ja";
    $$('a[href*="app/level-test.html"]').forEach(function (a) {
      setAppLangHref(a, lang);
    });
    $$('a[href*="app/travel-studio/"]').forEach(function (a) {
      setAppLangHref(a, subAppLang);
    });
    $$('a[href^="app/"], a[href^="./app/"], a[href^="/levelupk/app/"]').forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("app/travel-studio/") !== -1 || href.indexOf("app/level-test.html") !== -1) return;
      setAppLangHref(a, subAppLang);
    });

    /* 2026-12-21：韓国語画面では、日本語・英語のみ対応のサブアプリへのリンクに
       ツールチップの案内を添える（ヘッダーの旅スタジオ・ボタン） */
    var hdrTravel = $(".hdr-travel");
    if (hdrTravel) {
      if (lang === "ko") {
        var subNoteTitle = t("common.subappLangTitle");
        if (typeof subNoteTitle === "string") hdrTravel.setAttribute("title", subNoteTitle);
      } else {
        hdrTravel.removeAttribute("title");
      }
    }

    applyHoliday();
    updateTrackLabels();

    /* 2026-12-14：自動翻訳よけ。言語を切り替えたあとのテキストに固有名詞を包み直す */
    pnApply(document.body);

    /* 2026-12-21：言語を切り替えるとタグの折り返しも変わるため、カードの高さをそろえ直す */
    balanceCards();

    if (!opts || !opts.silent) safeSet(window.localStorage, LANG_KEY, lang);

    /* 2026-12-23：画像プレビュー（ライトボックス）が開いていたら閉じる（言語切り替え時の文言ずれ防止） */
    if (typeof window.LK_CLOSE_LIGHTBOX === "function") window.LK_CLOSE_LIGHTBOX();
  }

  /* ---------- routing ---------- */
  function currentView() {
    var hash = (location.hash || "").replace("#", "");
    if (VIEWS.indexOf(hash) !== -1) return hash;
    if (SECTION_VIEWS[hash]) return SECTION_VIEWS[hash];
    return "home";
  }

  var initialRoute = true;

  function showView(id, focusHeading) {
    var target = VIEWS.indexOf(id) !== -1 ? id : "home";
    $$(".view").forEach(function (view) {
      view.classList.toggle("is-active", view.getAttribute("data-view") === target);
    });
    var subviewHomeBar = document.getElementById("subview-home-bar");
    if (subviewHomeBar) {
      subviewHomeBar.hidden = (target === "home");
    }

    /* 2026-12-11：初回に #home などで開いたとき、ブラウザのアンカー移動が
       固定ヘッダーの下にヒーローを隠していたため、初回も先頭へ戻す。 */
    window.scrollTo({ top: 0, behavior: "auto" });

    if (focusHeading) {
      var heading = $('#' + target + ' h2[tabindex="-1"], #' + target + ' h1');
      if (heading) {
        try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
      }
    }
    initialRoute = false;

    /* 2026-12-14：セクションへの直接リンクは、開いたあとそのカードまで移動する */
    var sectionId = (location.hash || "").replace("#", "");
    if (SECTION_VIEWS[sectionId] === target) {
      var section = document.getElementById(sectionId);
      if (section) {
        try { section.scrollIntoView({ block: "start" }); } catch (e) { section.scrollIntoView(); }
      }
    }

    trackView(target);
    if (target === "home") balanceCards();
  }

  function route(focusHeading) {
    showView(currentView(), focusHeading);
  }

  /* ---------- analytics (GA4) ---------- */
  /* 画面（#sebome / #sebome-fees / #sebome-adult / #online / #books / #audio / #profile / #profile-dong）ごとに
     page_view を送る。GA4 は初期表示の page_location から #より後ろを落とすため、
     page_location と page_title を画面名つきで上書きして「セクション別」に見られるようにする。
     同じ画面が連続で来たときは送らない（重複発火の防止）。 */
  var GA_MEASUREMENT_ID = "G-DQSEK3SPGJ";
  var BRAND = "Level Up K with MiAe Ssem";
  var VIEW_TITLE_KEYS = {
    home: "meta.title",
    books: "books.title",
    audio: "audio.title",
    "audio-help": "audioHelp.title",
    sebome: "sebome.title",
    "sebome-fees": "fees.title",
    "sebome-adult": "adult.title",
    online: "online.title",
    profile: "profile.title",
    "profile-dong": "dong.title"
  };
  var lastTrackedView = null;
  var lastTrackedAt = 0;
  var firstRoute = true;

  /* page_title は表示言語に関係なく日本語で固定する（同じセクションが言語ごとに
     別の行へ分かれないようにするため）。表示言語は language パラメータで送る。 */
  function viewTitle(view) {
    var ja = (window.I18N && window.I18N.ja) || {};
    var label = lookup(ja, VIEW_TITLE_KEYS[view] || "meta.title");
    if (view === "home") return label || document.title;
    return (label ? label + "｜" : "") + BRAND;
  }

  function trackView(view) {
    if (typeof window.gtag !== "function") return;

    /* #main のような画面ではないアンカーはページビューに数えない
       （#diary-vol1 など教材画面内のカードへの直接リンクは SECTION_VIEWS の画面として数える） */
    var hash = (location.hash || "").replace("#", "");
    if (hash && VIEWS.indexOf(hash) === -1 && !SECTION_VIEWS[hash]) return;

    /* 初回のルートは、ページロード時に GA4（拡張計測）が送る自動 page_view が
       location.href（utm_* を含む）で数えるので、ここでは重ねて送らない。
       #books / #sebome などセクションへの直接ランディングでも同じく重ねない（2026-12-23 重複防止）。
       （実測：send_page_view:false でもロード時に自動 page_view が1回送られる） */
    if (firstRoute) {
      firstRoute = false;
      return;
    }

    var now = Date.now();
    if (view === lastTrackedView && now - lastTrackedAt < 1500) return;
    lastTrackedView = view;
    lastTrackedAt = now;

    /* page_location には location.search（utm_* を含む）をそのまま残す */
    var path = location.pathname + (location.search || "") + (view === "home" ? "" : "#" + view);
    window.gtag("event", "page_view", {
      send_to: GA_MEASUREMENT_ID,
      page_location: location.origin + path,
      page_title: viewTitle(view),
      section: view,
      /* GA4 の予約パラメータ「language」は送れないため content_language にする */
      content_language: lang
    });
  }

  /* ---------- splash ---------- */
  function initSplash() {
    var splash = $("#splash");
    if (!splash) return;

    var skipped = document.documentElement.classList.contains("splash-skip");
    if (skipped) {
      finishImmediately(splash);
      return;
    }

    document.body.classList.add("splash-lock");
    var done = false;
    var timer = window.setTimeout(dismiss, 1800);

    function dismiss() {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      safeSet(window.sessionStorage, SPLASH_KEY, "1");
      splash.classList.add("is-leaving");
      document.body.classList.remove("splash-lock");
      window.setTimeout(function () {
        splash.setAttribute("hidden", "");
      }, 650);
      document.removeEventListener("keydown", onKey);
      splash.removeEventListener("click", onClick);
    }

    function onClick(event) {
      if (event.target && event.target.closest && event.target.closest(".splash__skip")) return;
      dismiss();
    }

    function onKey(event) {
      if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
        event.preventDefault();
        dismiss();
      }
    }

    splash.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    var skipBtn = $("#splash-skip");
    if (skipBtn) skipBtn.addEventListener("click", dismiss);
  }

  function finishImmediately(splash) {
    splash.setAttribute("hidden", "");
    document.body.classList.remove("splash-lock");
  }

  /* ---------- audio gate + player ---------- */
  var player = { audio: null, rows: [] };

  function unlockAudio(animate) {
    var gate = $("#audio-gate");
    var panel = $("#audio-player");
    if (!panel) return;

    if (gate) gate.setAttribute("hidden", "");
    panel.removeAttribute("hidden");
    safeSet(window.sessionStorage, AUDIO_KEY, "1");

    if (!player.rows.length) buildTracks();

    if (animate) {
      var heading = panel.querySelector("h3");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
      }
    }
  }

  function buildTracks() {
    var list = $("#track-list");
    if (!list) return;
    list.innerHTML = "";
    player.rows = [];

    CONFIG.tracks.forEach(function (track, index) {
      var li = document.createElement("li");
      li.className = "track";
      li.dataset.index = String(index);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "track__play";
      btn.setAttribute("aria-label", t("audio.playLabel"));
      btn.innerHTML = iconPlay();
      if (track.comingSoon) {
        li.dataset.state = "error";
        btn.disabled = true;
        btn.setAttribute("aria-disabled", "true");
        li.classList.add("is-soon");
      }

      var main = document.createElement("div");
      main.className = "track__main";

      var title = document.createElement("p");
      title.className = "track__title";
      var titleText = document.createElement("span");
      titleText.className = "track__name";
      title.appendChild(titleText);
      if (track.sample) {
        var badge = document.createElement("span");
        badge.className = "badge";
        badge.dataset.role = "sample-badge";
        title.appendChild(badge);
      }

      var bar = document.createElement("div");
      bar.className = "track__bar";
      var fill = document.createElement("span");
      bar.appendChild(fill);

      main.appendChild(title);
      main.appendChild(bar);

      var meta = document.createElement("div");
      meta.className = "track__meta";
      var time = document.createElement("span");
      time.className = "track__time";
      time.textContent = track.comingSoon ? "" : "0:00";
      var state = document.createElement("span");
      state.className = "track__state";
      meta.appendChild(time);
      meta.appendChild(state);

      li.appendChild(btn);
      li.appendChild(main);
      li.appendChild(meta);
      list.appendChild(li);

      if (!track.comingSoon) {
        btn.addEventListener("click", function () { toggleTrack(index); });
      }
      player.rows.push({ li: li, btn: btn, name: titleText, badge: badge || null, fill: fill, time: time, state: state });
    });

    updateTrackLabels();
    pnApply(document.body);
  }

  function updateTrackLabels() {
    if (!player.rows.length) return;
    CONFIG.tracks.forEach(function (track, index) {
      var row = player.rows[index];
      if (!row) return;
      row.name.textContent = track.title[lang] || track.title.ja;
      if (row.badge) row.badge.textContent = t("audio.sample") || "Sample";
      if (track.comingSoon) {
        row.state.textContent = t("audio.ready") || "Coming soon";
      } else if (row.li.dataset.state === "error") {
        row.state.textContent = t("audio.ready") || "Coming soon";
      }
      row.btn.setAttribute("aria-label", t("audio.playLabel") || "Play");
    });
  }

  function ensureAudio() {
    if (player.audio) return player.audio;
    var audio = new Audio();
    audio.preload = "none";
    audio.addEventListener("timeupdate", function () {
      var row = player.rows[currentTrack];
      if (!row || !audio.duration || !isFinite(audio.duration)) return;
      var ratio = audio.currentTime / audio.duration;
      row.fill.style.width = Math.min(100, Math.max(0, ratio * 100)) + "%";
      row.time.textContent = formatTime(audio.currentTime) + " / " + formatTime(audio.duration);
    });
    audio.addEventListener("ended", function () {
      var row = player.rows[currentTrack];
      if (row) {
        row.btn.innerHTML = iconPlay();
        row.btn.setAttribute("aria-label", t("audio.playLabel") || "Play");
        row.li.classList.remove("is-playing");
        row.fill.style.width = "0%";
        row.time.textContent = "0:00";
      }
      audio.pause();
    });
    audio.addEventListener("error", function () {
      var row = player.rows[currentTrack];
      if (!row) return;
      markError(row);
      row.li.classList.remove("is-playing");
      row.btn.innerHTML = iconPlay();
      try { player.audio.pause(); } catch (e) {}
    });
    player.audio = audio;
    return audio;
  }

  function markError(row) {
    row.li.dataset.state = "error";
    row.state.textContent = t("audio.ready") || "Coming soon";
    row.btn.setAttribute("aria-disabled", "true");
  }

  function toggleTrack(index) {
    var row = player.rows[index];
    var track = CONFIG.tracks[index];
    if (!row || !track) return;
    if (row.li.dataset.state === "error") return;

    var audio = ensureAudio();

    if (currentTrack === index && !audio.paused) {
      audio.pause();
      row.btn.innerHTML = iconPlay();
      row.btn.setAttribute("aria-label", t("audio.playLabel") || "Play");
      row.li.classList.remove("is-playing");
      return;
    }

    if (currentTrack !== index) {
      var prev = player.rows[currentTrack];
      if (prev) {
        prev.btn.innerHTML = iconPlay();
        prev.li.classList.remove("is-playing");
        prev.fill.style.width = "0%";
        prev.time.textContent = "0:00";
      }
      currentTrack = index;
      audio.src = track.src;
    }

    var playPromise = audio.play();
    row.btn.innerHTML = iconPause();
    row.btn.setAttribute("aria-label", t("audio.pauseLabel") || "Pause");
    row.li.classList.add("is-playing");

    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(function () {
        if (row.li.dataset.state !== "error") {
          row.li.classList.remove("is-playing");
          row.btn.innerHTML = iconPlay();
        }
      });
    }
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  function iconPlay() {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.2-6.8c.6-.4.6-1.3 0-1.7L9.6 4.3C8.9 3.9 8 4.4 8 5.2z"/></svg>';
  }
  function iconPause() {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>';
  }

  function initAudio() {
    var form = $("#audio-gate");
    if (!form) return;

    var input = $("#audio-pass");
    var error = $("#audio-error");

    if (safeGet(window.sessionStorage, AUDIO_KEY) === "1") {
      unlockAudio(false);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var value = (input.value || "").trim();
      var ok = value === CONFIG.audioPassword || value.toLowerCase() === CONFIG.audioPassword.toLowerCase();

      if (ok) {
        if (error) error.setAttribute("hidden", "");
        input.classList.remove("is-error");
        input.value = "";
        unlockAudio(true);
        return;
      }

      if (error) error.removeAttribute("hidden");
      input.classList.add("is-error");
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      window.setTimeout(function () { input.classList.remove("is-error"); }, 900);
    });
  }

  /* ---------- checkout ---------- */
  function initCheckout() {
    var link = $("#checkout-link");
    var box = document.querySelector("[data-qr-box]");
    var online = document.querySelector(".pay-online");

    if (!CONFIG.checkoutUrl && !CONFIG.checkoutQr) {
      /* 2026-12-11：決済リンク未設定のあいだは、押しても何も起きない
         ボタンと「準備中」QR を画面から外す（メール申込に一本化）。 */
      if (online) online.setAttribute("hidden", "");
      return;
    }

    if (box && CONFIG.checkoutQr) {
      var img = document.createElement("img");
      img.src = CONFIG.checkoutQr;
      img.alt = "";
      box.innerHTML = "";
      box.appendChild(img);
      box.classList.add("has-img");
    }

    if (link && CONFIG.checkoutUrl) {
      link.setAttribute("href", CONFIG.checkoutUrl);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener");
    }
  }


  /* ---------- preview gallery lightbox (2026-12-23) ---------- */
  function initLightbox() {
    var box = $("#lightbox");
    if (!box) return;
    var img = $("#lightbox-img");
    var cap = $("#lightbox-cap");
    var closeBtn = $(".lightbox__close", box);
    var lastFocus = null;
    var bgEls = [];

    /* モーダルを開いている間、背景（body直下のメイン内容・ヘッダー・フッター）を
       inert＋aria-hidden にして、読み上げ・フォーカスをモーダル内に閉じ込める。 */
    function setBackgroundInert(on) {
      if (on) {
        bgEls = [];
        Array.prototype.forEach.call(document.body.children, function (el) {
          if (el === box) return;
          if (/^(SCRIPT|STYLE|LINK|NOSCRIPT|TEMPLATE)$/i.test(el.tagName)) return;
          if (el.inert) return;
          bgEls.push({ el: el, ariaHidden: el.getAttribute("aria-hidden") });
          el.inert = true;
          el.setAttribute("aria-hidden", "true");
        });
      } else {
        bgEls.forEach(function (rec) {
          rec.el.inert = false;
          if (rec.ariaHidden === null) rec.el.removeAttribute("aria-hidden");
          else rec.el.setAttribute("aria-hidden", rec.ariaHidden);
        });
        bgEls = [];
      }
    }

    function open(btn) {
      var thumb = btn.querySelector("img");
      var caption = btn.querySelector(".pgallery__cap");
      if (!thumb || !img || !cap) return;
      lastFocus = btn;
      img.setAttribute("src", thumb.getAttribute("src") || "");
      img.setAttribute("alt", thumb.getAttribute("alt") || "");
      cap.textContent = caption ? caption.textContent : "";
      box.removeAttribute("hidden");
      document.body.classList.add("lightbox-open");
      setBackgroundInert(true);
      if (closeBtn) {
        try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); }
      }
    }

    function close() {
      if (box.hidden) return;
      box.setAttribute("hidden", "");
      document.body.classList.remove("lightbox-open");
      setBackgroundInert(false);
      if (img) { img.setAttribute("src", ""); img.setAttribute("alt", ""); }
      if (lastFocus) {
        try { lastFocus.focus({ preventScroll: true }); } catch (e) { lastFocus.focus(); }
        lastFocus = null;
      }
    }

    window.LK_CLOSE_LIGHTBOX = close;

    document.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var opener = target.closest("[data-lightbox]");
      if (opener) { event.preventDefault(); open(opener); return; }
      if (!box.hidden && target.closest("[data-lightbox-close]")) close();
    });

    document.addEventListener("keydown", function (event) {
      if (box.hidden) return;
      if (event.key === "Escape" || event.key === "Esc") { event.preventDefault(); close(); return; }
      if (event.key === "Tab") { event.preventDefault(); if (closeBtn) closeBtn.focus(); }
    });
  }

  /* ---------- 2026-12-26：教材画面の1問ミニクイズ ----------
     正解は ② を（data-opt="reul"）。タップすると、その場で正解と解説を出します。
     言語を切り替えたときは、選んだ答えはそのままに、判定文だけ入れ替えます。 */
  var miniQuiz = { answered: false, choice: null };

  function refreshMiniQuiz() {
    var quiz = document.getElementById("mini-quiz");
    if (!quiz) return;
    var verdict = document.getElementById("quiz-verdict");
    if (!verdict) return;
    if (!miniQuiz.answered) { verdict.textContent = ""; return; }
    var ok = miniQuiz.choice === "reul";
    var message = t(ok ? "learn.quizCorrect" : "learn.quizWrong");
    verdict.textContent = typeof message === "string" ? message : "";
    quiz.setAttribute("data-state", ok ? "correct" : "wrong");
  }

  function initMiniQuiz() {
    var quiz = document.getElementById("mini-quiz");
    if (!quiz) return;
    var result = document.getElementById("quiz-result");
    var opts = $$(".quiz__opt", quiz);
    opts.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var choice = btn.getAttribute("data-opt");
        miniQuiz.answered = true;
        miniQuiz.choice = choice;
        opts.forEach(function (b) {
          var isChoice = b === btn;
          var isRight = b.getAttribute("data-opt") === "reul";
          b.setAttribute("aria-pressed", isChoice ? "true" : "false");
          b.classList.toggle("is-selected", isChoice);
          b.classList.toggle("is-correct", isRight);
          b.classList.toggle("is-wrong", isChoice && !isRight);
        });
        if (result) result.hidden = false;
        refreshMiniQuiz();
      });
    });
    refreshMiniQuiz();
  }

  /* ---------- boot ---------- */
  function boot() {
    var langParam = null;
    try { langParam = new URLSearchParams(location.search).get("lang"); } catch (e) {}
    if (langParam && ["ja", "en", "ko"].indexOf(langParam) === -1) langParam = null;
    var saved = safeGet(window.localStorage, LANG_KEY);
    applyLang(langParam || saved || "ja", { silent: Boolean(langParam) });

    /* 2026-12-21：年末バナーの自動終了を、ページを開いたまま年を越しても
       確実に反映する（1分ごとに時刻を再判定。2026-12-31 23:59:59 JST を過ぎたら非表示）。 */
    if (window.LK_HOLIDAY && !window.LK_HOLIDAY._tick) {
      window.LK_HOLIDAY._tick = setInterval(function () {
        applyHoliday();
        /* 2026-12-21：ページを開いたまま年を越しても、経歴年数・西暦を新しい年に切り替える */
        var yEls = $$("[data-exp-years]");
        if (yEls.length && yEls[0].getAttribute("data-exp-years") !== String(expYears())) {
          applyLang(lang, { silent: true });
        }
      }, 60000);
    }

    /* 2026-12-21：画面幅が変わったとき、フォント読み込み後にもカードの高さをそろえ直す */
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(balanceCards, 120);
    });
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () { balanceCards(); });
    }

    $$(".lang__btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLang(btn.getAttribute("data-lang"));
      });
    });

    var page = null;
    try { page = new URLSearchParams(location.search).get("page"); } catch (e) {}
    if (page === "audio" && location.hash !== "#audio") {
      /* 2026-12-21：?page=audio を #audio に直すとき、utm_* や lang など他のクエリは残す */
      try {
        var audioParams = new URLSearchParams(location.search);
        audioParams.delete("page");
        var audioQs = audioParams.toString();
        history.replaceState(null, "", location.pathname + (audioQs ? "?" + audioQs : "") + "#audio");
      } catch (e) {
        try { history.replaceState(null, "", location.pathname + (location.search || "") + "#audio"); } catch (e2) { location.hash = "audio"; }
      }
    }

    window.addEventListener("hashchange", function () { route(true); });
    route(false);

    initSplash();
    initAudio();
    initCheckout();
    initLightbox();
    initPeekFaqMore();
    initMiniQuiz();

    var brand = $(".brand");
    if (brand) {
      brand.addEventListener("click", function () {
        if (currentView() !== "home") return;
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
