/* Level Up K — v3 「Modern Sleek × Playful Micro-UI」 preview interactions
   Language switch (JP/EN/KR) · sliding pill tabs (roadmap + book filter) ·
   modal system (welcome / terms / result mock-up) · floating dock · subtle reveal.
   No dependencies. */
(function () {
  "use strict";

  var html = document.documentElement;
  html.classList.add("js");

  var I18N = window.PREVIEW_I18N || {};
  var SUPPORTED = ["ja", "en", "ko"];
  var current = "ja";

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
  function paramLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q && SUPPORTED.indexOf(q) !== -1) return q;
    } catch (e) {}
    return null;
  }
  function storedLang() {
    try {
      var s = localStorage.getItem("lpk_v3_lang");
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
        nodes[i].textContent = dict[key];
      }
    }
    var ariaNodes = document.querySelectorAll("[data-i18n-aria]");
    for (var a = 0; a < ariaNodes.length; a++) {
      var akey = ariaNodes[a].getAttribute("data-i18n-aria");
      if (Object.prototype.hasOwnProperty.call(dict, akey)) {
        ariaNodes[a].setAttribute("aria-label", dict[akey]);
      }
    }

    var page = document.body.getAttribute("data-page");
    var prefix = page === "overseas" ? "meta.ov" : "meta.home";
    if (dict[prefix + ".title"]) document.title = dict[prefix + ".title"];
    var desc = document.querySelector('meta[name="description"]');
    if (desc && dict[prefix + ".desc"]) desc.setAttribute("content", dict[prefix + ".desc"]);

    var btns = document.querySelectorAll(".lang__btn");
    for (var j = 0; j < btns.length; j++) {
      var on = btns[j].getAttribute("data-lang") === lang;
      btns[j].classList.toggle("is-active", on);
      btns[j].setAttribute("aria-pressed", on ? "true" : "false");
    }

    try { localStorage.setItem("lpk_v3_lang", lang); } catch (e) {}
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
  current = paramLang() || storedLang() || "ja";

  /* ---------- Saebom Roadmap tabs ---------- */
  var rm = document.querySelector("[data-roadmap]");
  var selectStep = function () {};
  if (rm) {
    var rmTabsEl = rm.querySelector(".rm__tabs");
    var tabs = Array.prototype.slice.call(rm.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(rm.querySelectorAll('[role="tabpanel"]'));
    var moveRmPill = initPill(rmTabsEl, ".rm-tab");
    var rmPill = rmTabsEl.querySelector(".seg__pill");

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
      openModal(document.getElementById("modal-welcome"), this);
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

  /* ---------- Welcome modal: auto open once (suppressible for the day) ---------- */
  var wm = document.getElementById("modal-welcome");
  var SUPPRESS_KEY = "lpk_v3_welcome_suppress";
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function isSuppressed() {
    try { return localStorage.getItem(SUPPRESS_KEY) === todayStr(); } catch (e) { return false; }
  }
  if (wm) {
    var dismissCb = document.getElementById("welcome-dismiss");
    if (dismissCb) {
      dismissCb.checked = isSuppressed();
      dismissCb.addEventListener("change", function () {
        try {
          if (dismissCb.checked) localStorage.setItem(SUPPRESS_KEY, todayStr());
          else localStorage.removeItem(SUPPRESS_KEY);
        } catch (e) {}
      });
    }
    var noAuto = false;
    try { noAuto = new URLSearchParams(location.search).get("welcome") === "0"; } catch (e) {}
    if (!noAuto && !isSuppressed()) {
      setTimeout(function () {
        if (!modalState.current) openModal(wm, document.querySelector("[data-open-welcome]"));
      }, 420);
    }
  }

  /* ---------- floating dock: on small screens tuck it away while the hero/doors are on screen ---------- */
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
