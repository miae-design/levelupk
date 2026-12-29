/* Level Up K — v2 editorial preview: language switch + roadmap tabs + touch doors (no dependencies) */
(function () {
  "use strict";
  var I18N = window.PREVIEW_I18N || {};
  var SUPPORTED = ["ja", "en", "ko"];

  function paramLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q && SUPPORTED.indexOf(q) !== -1) return q;
    } catch (e) {}
    return null;
  }

  function storedLang() {
    try {
      var s = localStorage.getItem("lpk_v2_lang");
      if (s && SUPPORTED.indexOf(s) !== -1) return s;
    } catch (e) {}
    return null;
  }

  var current = paramLang() || storedLang() || "ja";

  function applyLang(lang) {
    if (SUPPORTED.indexOf(lang) === -1) lang = "ja";
    current = lang;
    var dict = I18N[lang] || {};
    document.documentElement.setAttribute("lang", lang);
    document.body.setAttribute("data-lang", lang);

    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute("data-i18n");
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        nodes[i].textContent = dict[key];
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

    try {
      localStorage.setItem("lpk_v2_lang", lang);
    } catch (e) {}
    try {
      var u = new URL(location.href);
      if (lang === "ja") u.searchParams.delete("lang");
      else u.searchParams.set("lang", lang);
      history.replaceState(null, "", u.pathname + (u.search || "") + (u.hash || ""));
    } catch (e) {}
  }

  var langBtns = document.querySelectorAll(".lang__btn");
  for (var b = 0; b < langBtns.length; b++) {
    langBtns[b].addEventListener("click", function () {
      applyLang(this.getAttribute("data-lang"));
    });
  }
  applyLang(current);

  /* ---------- Saebom Roadmap tabs ---------- */
  var rm = document.querySelector("[data-roadmap]");
  if (rm) {
    var tabs = Array.prototype.slice.call(rm.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(rm.querySelectorAll('[role="tabpanel"]'));

    var selectStep = function (n, moveFocus) {
      n = String(n);
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-step") === n;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on && moveFocus) t.focus();
      });
      panels.forEach(function (p) {
        var on = p.getAttribute("data-panel") === n;
        p.hidden = !on;
        p.classList.toggle("is-active", on);
      });
    };

    tabs.forEach(function (t, idx) {
      t.addEventListener("click", function () {
        selectStep(t.getAttribute("data-step"));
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
          selectStep(tabs[next].getAttribute("data-step"), true);
        }
      });
    });

    var jumpers = document.querySelectorAll("[data-open-step]");
    for (var k = 0; k < jumpers.length; k++) {
      jumpers[k].addEventListener("click", function () {
        selectStep(this.getAttribute("data-open-step"));
      });
    }

    selectStep(1);
  }

  /* ---------- Three doors: on touch devices the first tap opens the door,
       the second tap follows the link (desktop uses CSS hover / focus) ---------- */
  var doors = Array.prototype.slice.call(document.querySelectorAll(".door"));
  var hoverNone = window.matchMedia && window.matchMedia("(hover: none)").matches;
  if (doors.length) {
    var closeDoors = function (except) {
      doors.forEach(function (d) {
        if (d !== except) d.classList.remove("is-open");
      });
    };
    doors.forEach(function (door) {
      door.addEventListener("click", function (e) {
        if (!hoverNone) return; // desktop / mouse: follow the link directly
        if (door.classList.contains("is-open")) return; // second tap navigates
        e.preventDefault();
        closeDoors(door);
        door.classList.add("is-open");
      });
    });
    document.addEventListener("click", function (e) {
      if (!hoverNone) return;
      var inside = doors.some(function (d) { return d.contains(e.target); });
      if (!inside) closeDoors(null);
    });
  }
})();
