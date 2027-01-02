/* Level Up K — v3.2 「Couture Mugunghwa」 preview interactions
   Couture opening splash (once per session · tap to enter · ?splash=1 replays) ·
   language switch (JP/EN/KR) · sliding tabs (roadmap + book filter) ·
   modal system (welcome on demand from the dock / terms / result mock-up) ·
   floating dock · subtle reveal. No dependencies. */
(function () {
  "use strict";

  var html = document.documentElement;
  html.classList.add("js");

  var I18N = window.PREVIEW_I18N || {};
  var SUPPORTED = ["ja", "en", "ko"];
  var current = "ja";

  /* years of teaching experience = current year − 2011 (2026 → 15, 2027 → 16) */
  var EXP_START_YEAR = 2011;
  function fillYears(value) {
    if (typeof value !== "string") return value;
    return value
      .replace(/\{years\}/g, String(Math.max(1, new Date().getFullYear() - EXP_START_YEAR)))
      .replace(/\{year\}/g, String(new Date().getFullYear()));
  }

  /* per-page <title> / meta description keys */
  var META_PREFIX = {
    home: "meta.home",
    overseas: "meta.ov",
    profile: "meta.profile",
    "profile-dong": "meta.profileDong",
    online: "meta.online",
    adult: "meta.adult"
  };

  function qsParam(name) {
    try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; }
  }

  /* ---------- sliding pill segments ---------- */
  var pillMovers = [];
  function initPill(container, btnSelector) {
    var pill = container.querySelector(".seg__pill");
    function move() {
      var btn = container.querySelector(btnSelector + ".is-active");
      if (!btn || !pill) return;
      pill.style.left = btn.offsetLeft + "px";
      pill.style.top = btn.offsetTop + "px";
      pill.style.width = btn.offsetWidth + "px";
      pill.style.height = btn.offsetHeight + "px";
    }
    pillMovers.push(move);
    return move;
  }
  function moveAllPills() {
    for (var i = 0; i < pillMovers.length; i++) pillMovers[i]();
  }

  /* ---------- language ---------- */
  function storedLang() {
    try {
      var s = localStorage.getItem("lpk_v32_lang");
      if (s && SUPPORTED.indexOf(s) !== -1) return s;
    } catch (e) {}
    return null;
  }

  function applyLang(lang) {
    if (SUPPORTED.indexOf(lang) === -1) lang = "ja";
    current = lang;
    var dict = I18N[lang] || {};
    html.setAttribute("lang", lang);
    document.body.setAttribute("data-lang", lang);

    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute("data-i18n");
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        var val = fillYears(dict[key]);
        if (val.indexOf("\n") !== -1) {
          /* editorial line break: "\n" becomes <br> (used for the hero headline) */
          var parts = val.split("\n");
          nodes[i].textContent = "";
          for (var p = 0; p < parts.length; p++) {
            if (p) nodes[i].appendChild(document.createElement("br"));
            nodes[i].appendChild(document.createTextNode(parts[p]));
          }
        } else {
          nodes[i].textContent = val;
        }
      }
    }
    var ariaNodes = document.querySelectorAll("[data-i18n-aria]");
    for (var a = 0; a < ariaNodes.length; a++) {
      var akey = ariaNodes[a].getAttribute("data-i18n-aria");
      if (Object.prototype.hasOwnProperty.call(dict, akey)) {
        ariaNodes[a].setAttribute("aria-label", dict[akey]);
      }
    }
    var altNodes = document.querySelectorAll("[data-i18n-alt]");
    for (var al = 0; al < altNodes.length; al++) {
      var alkey = altNodes[al].getAttribute("data-i18n-alt");
      if (Object.prototype.hasOwnProperty.call(dict, alkey)) {
        altNodes[al].setAttribute("alt", dict[alkey]);
      }
    }
    /* data-only-lang は 1 値（"ko"）のほか、空白区切りの複数値（"ja en"）にも対応する。
       2027-01-02: #miniapps（Pickle ミニアプリ）で ja・en の2言語に同じカードを出すため。 */
    var onlyNodes = document.querySelectorAll("[data-only-lang]");
    for (var ol = 0; ol < onlyNodes.length; ol++) {
      var onlyList = " " + onlyNodes[ol].getAttribute("data-only-lang") + " ";
      onlyNodes[ol].hidden = onlyList.indexOf(" " + lang + " ") === -1;
    }

    var page = document.body.getAttribute("data-page");
    var prefix = META_PREFIX[page] || "meta.home";
    if (dict[prefix + ".title"]) document.title = dict[prefix + ".title"];
    var desc = document.querySelector('meta[name="description"]');
    if (desc && dict[prefix + ".desc"]) desc.setAttribute("content", dict[prefix + ".desc"]);

    var btns = document.querySelectorAll(".lang__btn");
    for (var j = 0; j < btns.length; j++) {
      var on = btns[j].getAttribute("data-lang") === lang;
      btns[j].classList.toggle("is-active", on);
      btns[j].setAttribute("aria-pressed", on ? "true" : "false");
    }

    try { localStorage.setItem("lpk_v32_lang", lang); } catch (e) {}
    try {
      var u = new URL(location.href);
      if (lang === "ja") u.searchParams.delete("lang");
      else u.searchParams.set("lang", lang);
      history.replaceState(null, "", u.pathname + (u.search || "") + (u.hash || ""));
    } catch (e) {}

    /* tab labels change width with language → re-measure the sliding pills */
    moveAllPills();
    requestAnimationFrame(moveAllPills);
  }

  var langBtns = document.querySelectorAll(".lang__btn");
  for (var b = 0; b < langBtns.length; b++) {
    langBtns[b].addEventListener("click", function () {
      applyLang(this.getAttribute("data-lang"));
    });
  }
  var qLang = qsParam("lang");
  current = (qLang && SUPPORTED.indexOf(qLang) !== -1 ? qLang : null) || storedLang() || "ja";

  /* ---------- Saebom Roadmap tabs ---------- */
  var rm = document.querySelector("[data-roadmap]");
  var selectStep = function () {};
  if (rm) {
    var rmTabsEl = rm.querySelector(".rm__tabs");
    var tabs = Array.prototype.slice.call(rm.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(rm.querySelectorAll('[role="tabpanel"]'));
    var moveRmPill = initPill(rmTabsEl, ".rm-tab");

    selectStep = function (n, moveFocus, animate) {
      n = String(n);
      rmTabsEl.setAttribute("data-active", n);
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-step") === n;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on && moveFocus) t.focus();
      });
      moveRmPill();
      panels.forEach(function (p) {
        var on = p.getAttribute("data-panel") === n;
        if (on) {
          p.hidden = false;
          p.classList.remove("is-enter");
          if (animate !== false) {
            void p.offsetWidth;
            p.classList.add("is-enter");
          }
        } else {
          p.hidden = true;
          p.classList.remove("is-enter");
        }
      });
    };

    tabs.forEach(function (t, idx) {
      t.addEventListener("click", function () {
        selectStep(t.getAttribute("data-step"), false, true);
      });
      t.addEventListener("keydown", function (e) {
        var next = null;
        var len = tabs.length;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % len;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + len) % len;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = len - 1;
        if (next !== null) {
          e.preventDefault();
          selectStep(tabs[next].getAttribute("data-step"), true, true);
        }
      });
    });

    var jumpers = document.querySelectorAll("[data-open-step]");
    for (var k = 0; k < jumpers.length; k++) {
      jumpers[k].addEventListener("click", function () {
        if (modalState.current) closeModal(false);
        selectStep(this.getAttribute("data-open-step"), false, true);
      });
    }

    selectStep(1, false, false);
  }

  /* ---------- Book filter ---------- */
  var bookFilter = document.querySelector("[data-book-filter]");
  if (bookFilter) {
    var fBtns = Array.prototype.slice.call(bookFilter.querySelectorAll("[data-filter]"));
    var bookCards = Array.prototype.slice.call(document.querySelectorAll("[data-book-grid] .bookcard"));
    var moveBkPill = initPill(bookFilter, ".seg__btn");
    fBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var f = btn.getAttribute("data-filter");
        fBtns.forEach(function (x) {
          var on = x === btn;
          x.classList.toggle("is-active", on);
          x.setAttribute("aria-pressed", on ? "true" : "false");
        });
        moveBkPill();
        bookCards.forEach(function (c) {
          var show = f === "all" || c.getAttribute("data-cat") === f;
          c.classList.toggle("is-hide", !show);
          c.classList.remove("is-enter");
        });
        requestAnimationFrame(function () {
          bookCards.forEach(function (c, i) {
            if (c.classList.contains("is-hide")) return;
            void c.offsetWidth;
            c.style.setProperty("--d", (i % 6) * 0.035 + "s");
            c.classList.add("is-enter");
          });
        });
      });
    });
    moveBkPill();
  }

  /* ---------- Modal system ---------- */
  var modalState = { current: null, opener: null };
  var wm = document.getElementById("modal-welcome");
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function openModal(el, opener) {
    if (!el) return;
    if (modalState.current && modalState.current !== el) closeModal(false);
    modalState.current = el;
    modalState.opener = opener || document.activeElement;
    el.hidden = false;
    html.classList.add("modal-open");
    moveAllPills();
    var dialog = el.querySelector(".modal__dialog");
    if (dialog) {
      setTimeout(function () {
        if (modalState.current === el) dialog.focus();
      }, 40);
    }
  }

  function closeModal(restoreFocus) {
    var el = modalState.current;
    if (!el) return;
    el.hidden = true;
    html.classList.remove("modal-open");
    modalState.current = null;
    if (restoreFocus !== false && modalState.opener && typeof modalState.opener.focus === "function") {
      try { modalState.opener.focus({ preventScroll: true }); } catch (e) { modalState.opener.focus(); }
    }
    modalState.opener = null;
  }

  var openers = document.querySelectorAll("[data-modal-open]");
  for (var o = 0; o < openers.length; o++) {
    openers[o].addEventListener("click", function () {
      var id = this.getAttribute("data-modal-open");
      openModal(document.getElementById("modal-" + id), this);
    });
  }
  var closers = document.querySelectorAll("[data-modal-close]");
  for (var c = 0; c < closers.length; c++) {
    closers[c].addEventListener("click", function () { closeModal(true); });
  }
  var welcomeOpeners = document.querySelectorAll("[data-open-welcome]");
  for (var w = 0; w < welcomeOpeners.length; w++) {
    welcomeOpeners[w].addEventListener("click", function () {
      openModal(wm, this);
    });
  }

  document.addEventListener("keydown", function (e) {
    var el = modalState.current;
    if (!el) return;
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault();
      closeModal(true);
      return;
    }
    if (e.key === "Tab") {
      var dialog = el.querySelector(".modal__dialog");
      if (!dialog) return;
      var items = Array.prototype.slice.call(dialog.querySelectorAll(FOCUSABLE)).filter(function (n) {
        return n.offsetWidth > 0 || n.offsetHeight > 0 || n === document.activeElement;
      });
      if (!items.length) { e.preventDefault(); dialog.focus(); return; }
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === dialog) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
  });

  /* ---------- Couture opening splash ----------
     Shown once per session (sessionStorage). Tap / click / Enter / Space / Esc enters at once.
     `?splash=1` replays it; `?welcome=1` opens the welcome modal right after entry.
     The welcome modal NEVER auto-opens on its own — the dock button 「無料体験」 opens it. */
  var splashEl = document.getElementById("splash");
  var SPLASH_KEY = "lpk_v32_splash_seen";
  var SPLASH_MS = 2200;
  var splashActive = false;
  var splashTimer = null;

  function splashSeen() {
    try { return sessionStorage.getItem(SPLASH_KEY) === "1"; } catch (e) { return false; }
  }
  function afterSplashEntry() {
    if (qsParam("welcome") === "1" && wm) openModal(wm, document.querySelector("[data-open-welcome]"));
  }
  /* 2027-01-01: スプラッシュ中は html.splash-open でスクロールが止まっているため、
     index.html#audio-help などの #hash 着地がブラウザ任せでは効かない。
     スプラッシュを閉じたあとに、あらためて同じ位置へ移動し直す。 */
  function jumpToHash() {
    var h = location.hash;
    if (!h || h.length < 2) return;
    var id = h.slice(1);
    try { id = decodeURIComponent(id); } catch (e) {}
    var target = document.getElementById(id);
    if (!target) return;
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    try {
      root.style.scrollBehavior = "auto";
      target.scrollIntoView({ block: "start" });
    } catch (e) {
      try { target.scrollIntoView(); } catch (e2) {}
    }
    root.style.scrollBehavior = prev;
  }
  function finishSplash() {
    if (!splashActive || !splashEl) return;
    splashActive = false;
    if (splashTimer) { clearTimeout(splashTimer); splashTimer = null; }
    try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch (e) {}
    html.classList.remove("splash-open");
    splashEl.classList.add("is-leaving");
    setTimeout(function () {
      splashEl.hidden = true;
      splashEl.classList.remove("is-leaving");
    }, 860);
    afterSplashEntry();
    jumpToHash();
  }
  function showSplash() {
    if (!splashEl) return;
    splashActive = true;
    splashEl.hidden = false;
    html.classList.add("splash-open");
    splashTimer = setTimeout(finishSplash, SPLASH_MS);
  }
  if (splashEl) {
    splashEl.addEventListener("click", finishSplash);
    document.addEventListener("keydown", function (e) {
      if (!splashActive) return;
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar" || e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        finishSplash();
      }
    });
    if (qsParam("splash") === "1" || !splashSeen()) {
      showSplash();
    } else {
      splashEl.hidden = true;
      afterSplashEntry();
    }
  } else {
    afterSplashEntry();
  }

  /* ---------- floating dock: on small screens tuck it away while the doors are on screen ---------- */
  var dockEl = document.querySelector(".dock");
  if (dockEl) {
    var doorsEl = document.querySelector(".doors");
    var updateDock = function () {
      if (!doorsEl || window.innerWidth > 600) {
        dockEl.classList.remove("is-tucked");
        return;
      }
      var bottom = doorsEl.getBoundingClientRect().bottom;
      dockEl.classList.toggle("is-tucked", bottom > window.innerHeight - 60);
    };
    var dockTick = false;
    window.addEventListener("scroll", function () {
      if (dockTick) return;
      dockTick = true;
      requestAnimationFrame(function () { dockTick = false; updateDock(); });
    }, { passive: true });
    window.addEventListener("resize", updateDock);
    window.addEventListener("load", updateDock);
    updateDock();
  }

  /* ---------- reposition pills ---------- */
  window.addEventListener("resize", moveAllPills);
  window.addEventListener("load", moveAllPills);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(moveAllPills).catch(function () {});
  }
  setTimeout(moveAllPills, 300);
  applyLang(current);

  /* ---------- subtle scroll reveal ---------- */
  if ("IntersectionObserver" in window && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    var reveals = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
    if (reveals.length) {
      html.classList.add("js-reveal");
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("is-in");
            io.unobserve(en.target);
          }
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
      reveals.forEach(function (el) { io.observe(el); });
      window.addEventListener("load", function () {
        reveals.forEach(function (el) {
          if (el.getBoundingClientRect().top < window.innerHeight * 1.05) el.classList.add("is-in");
        });
      });
    }
  }
})();
