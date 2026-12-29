/* ============================================================
   ソウルさんぽ (서울 둘러보기) · 12-lesson QR web companion — shared engine
   100% original code. Handles hub rendering, lesson pages,
   the 7-game engine, audio (AI MP3 / device Korean TTS),
   missions, progress storage and QR/trial modes.
   ============================================================ */
(function () {
  "use strict";

  var SQ = (window.SQ = window.SQ || {});
  var L = window.SQ_LESSONS || {};
  var CONFIG = window.SQ_CONFIG || {};
  var params = new URLSearchParams(window.location.search);
  var MODE = (params.get("mode") || "").toLowerCase();
  var body = document.body;
  var PAGE = body.dataset.page || "";
  var LESSON_IDS = Object.keys(L).sort();

  /* ---------- Hub: ?lesson=01 shortcut redirect ---------- */
  if (PAGE === "hub") {
    var qlesson = params.get("lesson");
    if (qlesson && /^\d{1,2}$/.test(qlesson)) {
      var lid = String(qlesson).padStart(2, "0");
      if (L[lid]) {
        var rest = new URLSearchParams();
        params.forEach(function (v, k) { if (k !== "lesson") rest.set(k, v); });
        var qs = rest.toString();
        window.location.replace("./lesson" + lid + ".html" + (qs ? "?" + qs : ""));
        return;
      }
    }
  }

  /* ---------- Game metadata ---------- */
  var GAMES = {
    balloon: { emoji: "🎈", name: "風船割り", how: "日本語の意味に合うことばの風船を押して割りましょう。" },
    build: { emoji: "🧩", name: "文づくり", how: "ことばブロックを順番に押して、韓国語の文を完成させましょう。" },
    listen: { emoji: "🎧", name: "クイックリスニング", how: "韓国語を聞いて、合う日本語の意味を選びましょう。" },
    ox: { emoji: "⭕❌", name: "スピードO/X", how: "韓国語と日本語の意味が合っていたら ⭕、ちがったら ❌ を押しましょう。" },
    connect: { emoji: "🔗", name: "絵合わせ", how: "絵とことばを交互に押して、正しい組み合わせをつなぎましょう。" },
    path: { emoji: "🔤", name: "文字つなぎ", how: "日本語の意味に合うことばを、音節のタイルを順番に押して作ります。" },
    wheel: { emoji: "🎡", name: "ルーレット", how: "ルーレットを回して、止まったお題に答えましょう（3回）。" }
  };
  var GAME_ORDER = ["balloon", "build", "listen", "ox", "connect", "path", "wheel"];
  SQ.GAMES = GAMES;
  SQ.GAME_ORDER = GAME_ORDER;

  /* ---------- Tiny DOM helpers ---------- */
  function h(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "html") node.innerHTML = v;
        else if (k === "dataset") Object.keys(v).forEach(function (dk) { node.dataset[dk] = v[dk]; });
        else if (k.slice(0, 2) === "on" && typeof v === "function") node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? "" : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      (function add(kid) {
        if (kid === null || kid === undefined || kid === false) return;
        if (Array.isArray(kid)) kid.forEach(add);
        else if (kid.nodeType) node.appendChild(kid);
        else node.appendChild(document.createTextNode(String(kid)));
      })(arguments[i]);
    }
    return node;
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  /* ---------- Storage ---------- */
  var KEY = "sq12_v1:progress";
  var SPEED_KEY = "sq12_v1:speed";
  var fallbackStore = {};
  function readStore() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === "object") return o;
      }
      return JSON.parse(JSON.stringify(fallbackStore));
    } catch (e) { return JSON.parse(JSON.stringify(fallbackStore)); }
  }
  function writeStore(o) {
    fallbackStore = JSON.parse(JSON.stringify(o));
    try { window.localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function lessonProg(all, id) {
    var lp = (all && all[id]) || {};
    return {
      games: lp.games && typeof lp.games === "object" ? lp.games : {},
      missions: Array.isArray(lp.missions) ? [!!lp.missions[0], !!lp.missions[1]] : [false, false]
    };
  }
  function isLessonDone(lesson, gamesProg) {
    return lesson.games.every(function (k) { return !!(gamesProg && gamesProg[k] && gamesProg[k].done); });
  }
  SQ.readProgress = readStore;

  /* ---------- Audio: AI MP3 (Lesson 01) or device Korean TTS ---------- */
  var speed = 1;
  try {
    var savedSpeed = parseFloat(window.localStorage.getItem(SPEED_KEY));
    if (savedSpeed === 0.75 || savedSpeed === 1) speed = savedSpeed;
  } catch (e) {}
  var activeAudio = null;
  var DEFAULT_STATUS = "音声：AI音声（練習用）／端末の韓国語音声";

  function setStatus(text, kind) {
    var el = document.getElementById("audioStatus");
    if (!el) return;
    el.textContent = text || DEFAULT_STATUS;
    el.classList.remove("is-ai", "is-tts", "is-warn");
    if (kind === "ai") el.classList.add("is-ai");
    else if (kind === "tts") el.classList.add("is-tts");
    else if (kind === "warn") el.classList.add("is-warn");
  }
  function stopAudio() {
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.currentTime = 0; } catch (e) {}
      activeAudio = null;
    }
    try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (e) {}
    var list = document.querySelectorAll(".play-btn.is-playing");
    for (var i = 0; i < list.length; i++) list[i].classList.remove("is-playing");
  }
  function speakTTS(text, btn) {
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance === "undefined") {
      if (btn) btn.classList.remove("is-playing");
      setStatus("この端末では音声を再生できないようです", "warn");
      return;
    }
    try {
      var synth = window.speechSynthesis;
      synth.cancel();
      var u = new window.SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.rate = speed;
      var voices = [];
      try { voices = synth.getVoices() || []; } catch (e2) {}
      var ko = null;
      for (var i = 0; i < voices.length; i++) {
        var vl = String(voices[i].lang || "").toLowerCase().replace("_", "-");
        if (vl.indexOf("ko") === 0) { ko = voices[i]; break; }
      }
      if (ko) u.voice = ko;
      u.onend = function () { if (btn) btn.classList.remove("is-playing"); setStatus("端末の韓国語音声で再生しました", "tts"); };
      u.onerror = function () { if (btn) btn.classList.remove("is-playing"); setStatus("端末の韓国語音声を再生できませんでした", "warn"); };
      setStatus("端末の韓国語音声で再生中", "tts");
      synth.speak(u);
      try { if (synth.resume) synth.resume(); } catch (e3) {}
    } catch (e) {
      if (btn) btn.classList.remove("is-playing");
      setStatus("この端末では音声を再生できないようです", "warn");
    }
  }
  function playItem(text, audioPath, btn) {
    stopAudio();
    if (btn) btn.classList.add("is-playing");
    if (audioPath) {
      try {
        var a = new Audio(audioPath);
        activeAudio = a;
        a.playbackRate = speed;
        a.addEventListener("ended", function () {
          if (activeAudio === a) activeAudio = null;
          if (btn) btn.classList.remove("is-playing");
          setStatus("AI音声（練習用）で再生しました", "ai");
        });
        a.addEventListener("error", function () {
          if (activeAudio === a) activeAudio = null;
          speakTTS(text, btn);
        });
        setStatus("AI音声（練習用）で再生中", "ai");
        var p = a.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () {
            if (activeAudio === a) activeAudio = null;
            if (btn) btn.classList.remove("is-playing");
            setStatus("▶ を押すと AI音声（練習用）が流れます", "ai");
          });
        }
        return;
      } catch (e) { /* fall through to TTS */ }
    }
    speakTTS(text, btn);
  }
  SQ.playItem = playItem;

  function initSpeedControls() {
    var btns = Array.prototype.slice.call(document.querySelectorAll(".speed-btn"));
    function sync() {
      btns.forEach(function (b) {
        var v = parseFloat(b.dataset.speed);
        var on = (v === speed);
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var v = parseFloat(b.dataset.speed);
        if (v !== 1 && v !== 0.75) return;
        speed = v;
        try { window.localStorage.setItem(SPEED_KEY, String(speed)); } catch (e) {}
        if (activeAudio) { try { activeAudio.playbackRate = speed; } catch (e2) {} }
        sync();
      });
    });
    sync();
  }

  /* ---------- Run-scoped timers ---------- */
  var runTimers = [];
  var runIntervals = [];
  var runSeq = 0;
  function clearRunTimers() {
    runTimers.forEach(function (t) { clearTimeout(t); });
    runIntervals.forEach(function (t) { clearInterval(t); });
    runTimers = []; runIntervals = [];
  }
  function later(fn, ms) {
    var seq = runSeq;
    var t = setTimeout(function () {
      runTimers = runTimers.filter(function (x) { return x !== t; });
      if (seq === runSeq) fn();
    }, ms);
    runTimers.push(t);
    return t;
  }
  function cancelLater(t) {
    if (!t) return;
    clearTimeout(t);
    runTimers = runTimers.filter(function (x) { return x !== t; });
  }
  function every(fn, ms) {
    var seq = runSeq;
    var t = setInterval(function () {
      if (seq !== runSeq) { clearInterval(t); return; }
      fn();
    }, ms);
    runIntervals.push(t);
    return t;
  }

  /* ---------- Question prompt helper ---------- */
  function promptBox(opts) {
    var p = h("div", { class: "q-prompt" },
      opts.emoji ? h("span", { class: "q-emoji", "aria-hidden": "true" }, opts.emoji) : null,
      opts.label ? h("span", { class: "q-label" }, opts.label) : null,
      opts.ja ? h("strong", { class: "q-ja" }, opts.ja) : null
    );
    if (opts.answer) p.dataset.answer = opts.answer;
    return p;
  }

  /* ============================================================
     THE 7 GAMES
     ============================================================ */

  /* 1. 🎈 Balloon Pop */
  function gBalloon(lesson, api) {
    var items = shuffle(lesson.vocab).slice(0, 6);
    var total = items.length;
    var qi = 0, firstTry = 0, triedWrong = false;

    function render() {
      if (qi >= total) { api.finish(firstTry, total); return; }
      triedWrong = false;
      var item = items[qi];
      api.setProgress((qi + 1) + " / " + total);
      api.setScore("せいかい " + firstTry);
      var distractors = shuffle(lesson.vocab.filter(function (v) { return v.ko !== item.ko; })).slice(0, 5);
      var options = shuffle([item].concat(distractors));
      var prompt = promptBox({ emoji: item.emo, label: "この意味のことばは？", ja: item.ja, answer: item.ko });
      var msg = h("p", { class: "feedback-line", "aria-live": "polite" }, "意味に合う風船を1つ押しましょう。");
      var grid = h("div", { class: "balloon-grid" });
      options.forEach(function (opt) {
        var balloon = h("button", { class: "balloon", type: "button", "data-ko": opt.ko, "aria-label": opt.ko },
          h("span", { class: "balloon-shine", "aria-hidden": "true" }),
          h("span", { class: "balloon-word", lang: "ko" }, opt.ko),
          h("span", { class: "balloon-knot", "aria-hidden": "true" })
        );
        balloon.addEventListener("click", function () {
          if (balloon.disabled || balloon.classList.contains("is-popping")) return;
          if (opt.ko === item.ko) {
            if (!triedWrong) firstTry++;
            balloon.classList.add("is-popping");
            var all = grid.querySelectorAll(".balloon");
            for (var i = 0; i < all.length; i++) all[i].disabled = true;
            msg.textContent = "ぱんっ！ せいかい！";
            msg.className = "feedback-line is-good";
            api.setScore("せいかい " + firstTry);
            later(function () { qi++; render(); }, 560);
          } else {
            triedWrong = true;
            balloon.classList.add("is-wrong");
            msg.textContent = "おしい！ ほかの風船を探しましょう。";
            msg.className = "feedback-line is-bad";
            later(function () { balloon.classList.remove("is-wrong"); }, 420);
          }
        });
        grid.appendChild(balloon);
      });
      api.body.innerHTML = "";
      api.body.appendChild(prompt);
      api.body.appendChild(grid);
      api.body.appendChild(msg);
    }
    render();
    return {};
  }

  /* 2. 🧩 Sentence Builder */
  function gBuild(lesson, api) {
    var items = lesson.sentences.slice(0, 5);
    var total = items.length;
    var qi = 0, firstTry = 0;

    function render() {
      if (qi >= total) { api.finish(firstTry, total); return; }
      var s = items[qi];
      api.setProgress((qi + 1) + " / " + total);
      api.setScore("せいかい " + firstTry);
      var pool = shuffle(s.blocks.map(function (text, id) { return { text: text, id: id }; }));
      var built = [];
      var solved = false;
      var qMistakes = 0;

      var prompt = h("div", { class: "q-prompt build-prompt" },
        h("span", { class: "q-label" }, "場面：" + s.situation),
        h("strong", { class: "q-ja" }, "言いたいこと：" + s.ja)
      );
      prompt.dataset.answer = s.ko;
      var tray = h("div", { class: "build-tray", "aria-label": "こたえの欄" });
      var poolEl = h("div", { class: "build-pool" });
      var msg = h("p", { class: "feedback-line", "aria-live": "polite" }, "ことばブロックを順番に押して、文を完成させましょう。");
      var checkBtn = h("button", { class: "btn btn-primary", type: "button" }, "こたえ合わせ");
      var resetBtn = h("button", { class: "btn btn-soft", type: "button" }, "🔁 ならし直す");
      var controls = h("div", { class: "g-actions" }, checkBtn, resetBtn);

      function draw() {
        tray.innerHTML = "";
        tray.classList.toggle("is-empty", built.length === 0);
        built.forEach(function (b, bi) {
          var chip = h("button", { class: "build-chip", type: "button", lang: "ko", "aria-label": b.text + " をもどす" }, b.text);
          chip.addEventListener("click", function () {
            if (solved) return;
            built.splice(bi, 1);
            pool.push(b);
            draw();
          });
          tray.appendChild(chip);
        });
        if (built.length === 0) tray.appendChild(h("span", { class: "tray-hint" }, "ことばを 押して ならべましょう"));
        poolEl.innerHTML = "";
        pool.forEach(function (b) {
          var blk = h("button", { class: "word-block", type: "button", lang: "ko" }, b.text);
          blk.addEventListener("click", function () {
            if (solved) return;
            pool = pool.filter(function (x) { return x.id !== b.id; });
            built.push(b);
            draw();
          });
          poolEl.appendChild(blk);
        });
        checkBtn.disabled = solved || built.length !== s.blocks.length;
        resetBtn.disabled = solved;
      }

      checkBtn.addEventListener("click", function () {
        if (solved) return;
        var answer = built.map(function (b) { return b.text; }).join(" ");
        if (answer === s.ko) {
          solved = true;
          if (qMistakes === 0) firstTry++;
          tray.classList.add("is-correct");
          api.setScore("せいかい " + firstTry);
          msg.textContent = "✔ せいかい！ " + s.ko;
          msg.className = "feedback-line is-good";
          draw();
          later(function () { qi++; render(); }, 1200);
        } else {
          qMistakes++;
          tray.classList.remove("is-shake");
          void tray.offsetWidth;
          tray.classList.add("is-shake");
          msg.textContent = "おしい！ ことばの じゅんばんを たしかめましょう。";
          msg.className = "feedback-line is-bad";
        }
      });
      resetBtn.addEventListener("click", function () {
        if (solved) return;
        pool = shuffle(pool.concat(built));
        built = [];
        msg.textContent = "ならべ直しましょう。";
        msg.className = "feedback-line";
        draw();
      });

      api.body.innerHTML = "";
      api.body.appendChild(prompt);
      api.body.appendChild(tray);
      api.body.appendChild(poolEl);
      api.body.appendChild(controls);
      api.body.appendChild(msg);
      draw();
    }
    render();
    return {};
  }

  /* 3. 🎧 Quick Listen */
  function gListen(lesson, api) {
    var items = shuffle(lesson.sentences.slice()).slice(0, 5);
    var total = items.length;
    var qi = 0, firstTry = 0;

    function render() {
      if (qi >= total) { api.finish(firstTry, total); return; }
      var s = items[qi];
      var answered = false, revealed = false;
      api.setProgress((qi + 1) + " / " + total);
      api.setScore("せいかい " + firstTry);

      var prompt = h("div", { class: "q-prompt" },
        h("span", { class: "q-label" }, "🎧 何と言っているでしょうか？"),
        h("strong", { class: "q-ja" }, "音声を聞いて、合う意味を選びましょう。")
      );
      prompt.dataset.answer = s.ko;
      var playBtn = h("button", { class: "listen-play", type: "button", "aria-label": "韓国語をもう一度聞く" },
        h("span", { class: "listen-play-icon", "aria-hidden": "true" }, "🔊"),
        h("span", {}, "もう一度聞く")
      );
      playBtn.addEventListener("click", function () { playItem(s.ko, s.audio, playBtn); });
      var source = h("p", { class: "listen-source" }, s.audio ? "この音声：AI音声（練習用）" : "この音声：端末の韓国語音声");
      var koEl = h("p", { class: "listen-ko", lang: "ko", hidden: true }, s.ko);
      var revealBtn = h("button", { class: "listen-reveal", type: "button" }, "ヒント：韓国語の文を見る");
      revealBtn.addEventListener("click", function () {
        revealed = !revealed;
        koEl.hidden = !revealed;
        revealBtn.textContent = revealed ? "ヒント：韓国語の文を隠す" : "ヒント：韓国語の文を見る";
      });

      var wrongOpts = shuffle(lesson.sentences.filter(function (x) { return x.ko !== s.ko; }).map(function (x) { return x.ja; })).slice(0, 3);
      var options = shuffle([s.ja].concat(wrongOpts));
      var list = h("div", { class: "choice-list" });
      var msg = h("p", { class: "feedback-line", "aria-live": "polite" }, "");
      options.forEach(function (ja) {
        var b = h("button", { class: "choice-btn", type: "button" }, ja);
        b.addEventListener("click", function () {
          if (answered) return;
          answered = true;
          koEl.hidden = false;
          revealBtn.hidden = true;
          var ok = (ja === s.ja);
          if (ok) firstTry++;
          var all = list.querySelectorAll(".choice-btn");
          for (var i = 0; i < all.length; i++) {
            all[i].disabled = true;
            if (all[i].textContent === s.ja) all[i].classList.add("is-right");
          }
          if (!ok) b.classList.add("is-bad");
          api.setScore("せいかい " + firstTry);
          msg.textContent = ok ? ("✔ せいかい！ " + s.ko) : ("正解は「" + s.ja + "」です。韓国語は「" + s.ko + "」です。");
          msg.className = "feedback-line " + (ok ? "is-good" : "is-bad");
          later(function () { qi++; render(); }, 1300);
        });
        list.appendChild(b);
      });

      api.body.innerHTML = "";
      api.body.appendChild(prompt);
      api.body.appendChild(h("div", { class: "listen-box" }, playBtn, source, revealBtn, koEl));
      api.body.appendChild(list);
      api.body.appendChild(msg);
      later(function () { if (!answered) playItem(s.ko, s.audio, playBtn); }, 350);
    }
    render();
    return {};
  }

  /* 4. ⭕❌ Speed O/X */
  function gOx(lesson, api) {
    var pool = shuffle(lesson.vocab.slice());
    var trues = pool.slice(0, 4).map(function (v) { return { ko: v.ko, ja: v.ja, ok: true, actualJa: v.ja }; });
    var falses = [];
    for (var i = 0; i < 4; i++) {
      var a = pool[i], b = pool[i + 4];
      falses.push({ ko: a.ko, ja: b.ja, ok: false, actualJa: a.ja });
    }
    var items = shuffle(trues.concat(falses)).slice(0, 8);
    var total = items.length;
    var qi = 0, score = 0;

    function render() {
      if (qi >= total) { api.finish(score, total); return; }
      var item = items[qi];
      var answered = false;
      api.setProgress((qi + 1) + " / " + total);
      api.setScore("せいかい " + score);

      var timerBar = h("div", { class: "ox-timer", "aria-hidden": "true" }, h("i"));
      var card = h("div", { class: "ox-card" },
        h("p", { class: "q-label" }, "この韓国語と日本語の意味は合っていますか？"),
        h("p", { class: "ox-ko", lang: "ko" }, item.ko),
        h("p", { class: "ox-ja" }, item.ja)
      );
      card.dataset.answer = item.ok ? "O" : "X";
      var btnO = h("button", { class: "ox-btn ox-btn-ox", type: "button" }, "⭕ 正しい");
      var btnX = h("button", { class: "ox-btn ox-btn-x", type: "button" }, "❌ ちがう");
      var msg = h("p", { class: "feedback-line", "aria-live": "polite" }, "10秒以内に選びましょう。");
      var timeout = later(function () { resolve(null); }, 10000);

      function resolve(pick) {
        if (answered) return;
        answered = true;
        cancelLater(timeout);
        var correct = (pick !== null) && ((pick === "O") === item.ok);
        if (correct) score++;
        btnO.disabled = true;
        btnX.disabled = true;
        if (item.ok) btnO.classList.add("is-right"); else btnX.classList.add("is-right");
        if (pick === "O" && !item.ok) btnO.classList.add("is-bad");
        if (pick === "X" && item.ok) btnX.classList.add("is-bad");
        timerBar.style.opacity = ".35";
        api.setScore("せいかい " + score);
        if (pick === null) {
          msg.textContent = "時間切れです。" + (item.ok ? "⭕ 正しい" : "❌ ちがう") + " が正解でした。";
          msg.className = "feedback-line is-bad";
        } else if (correct) {
          msg.textContent = item.ok ? "⭕ せいかい！ 合っています。" : "❌ せいかい！ 意味は合っていません。";
          msg.className = "feedback-line is-good";
        } else {
          msg.textContent = "ざんねん。正解は " + (item.ok ? "⭕ 正しい" : "❌ ちがう") + "。" + (item.ok ? "" : "「" + item.ko + "」は「" + item.actualJa + "」という意味です。");
          msg.className = "feedback-line is-bad";
        }
        later(function () { qi++; render(); }, 1100);
      }
      btnO.addEventListener("click", function () { resolve("O"); });
      btnX.addEventListener("click", function () { resolve("X"); });

      api.body.innerHTML = "";
      api.body.appendChild(timerBar);
      api.body.appendChild(card);
      api.body.appendChild(h("div", { class: "ox-buttons" }, btnO, btnX));
      api.body.appendChild(msg);
    }
    render();
    return {};
  }

  /* 5. 🔗 Picture / Emoji Connect with SVG connector line */
  function gConnect(lesson, api) {
    var items = lesson.vocab.slice(0, 5);
    var total = items.length;
    var LINE_COLORS = ["#2f8f7a", "#e8a33a", "#e8635b", "#8c7ae6", "#5c9fc7"];
    var NS = "http://www.w3.org/2000/svg";
    var matched = 0, mistakes = 0, selLeft = null, selRight = null, locked = false;
    var links = [];

    var leftCol = h("div", { class: "connect-col left" });
    var rightCol = h("div", { class: "connect-col right" });
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "connect-lines");
    svg.setAttribute("aria-hidden", "true");
    var board = h("div", { class: "connect-board" }, leftCol, rightCol, svg);
    var msg = h("p", { class: "feedback-line", "aria-live": "polite" }, "絵とことばを交互に押して、つなぎましょう。");

    function tileEl(side, key) {
      return board.querySelector('.connect-tile[data-side="' + side + '"][data-key="' + key + '"]');
    }
    function score() { return Math.max(0, total - mistakes); }

    shuffle(items.map(function (v, i) { return i; })).forEach(function (i) {
      var v = items[i];
      var b = h("button", { class: "connect-tile is-emoji", type: "button", "data-key": String(i), "data-side": "left", "aria-label": "絵：" + v.ja }, v.emo);
      b.addEventListener("click", function () { choose("left", i, b); });
      leftCol.appendChild(b);
    });
    shuffle(items.map(function (v, i) { return i; })).forEach(function (i) {
      var v = items[i];
      var b = h("button", { class: "connect-tile is-word", type: "button", "data-key": String(i), "data-side": "right", lang: "ko" }, v.ko);
      b.addEventListener("click", function () { choose("right", i, b); });
      rightCol.appendChild(b);
    });

    function choose(side, key, btn) {
      if (locked || btn.classList.contains("is-matched")) return;
      if (side === "left") {
        if (selLeft && selLeft.key === key) { selLeft.btn.classList.remove("is-selected"); selLeft = null; return; }
        if (selLeft) selLeft.btn.classList.remove("is-selected");
        selLeft = { key: key, btn: btn };
        btn.classList.add("is-selected");
      } else {
        if (selRight && selRight.key === key) { selRight.btn.classList.remove("is-selected"); selRight = null; return; }
        if (selRight) selRight.btn.classList.remove("is-selected");
        selRight = { key: key, btn: btn };
        btn.classList.add("is-selected");
      }
      if (selLeft && selRight) attempt();
    }

    function attempt() {
      var L1 = selLeft, R1 = selRight;
      selLeft = null; selRight = null;
      L1.btn.classList.remove("is-selected");
      R1.btn.classList.remove("is-selected");
      if (L1.key === R1.key) {
        L1.btn.classList.add("is-matched");
        R1.btn.classList.add("is-matched");
        L1.btn.disabled = true;
        R1.btn.disabled = true;
        links.push({ left: L1.btn, right: R1.btn, color: LINE_COLORS[links.length % LINE_COLORS.length] });
        matched++;
        msg.textContent = items[L1.key].ko + " = " + items[L1.key].ja + "、せいかい！";
        msg.className = "feedback-line is-good";
        drawLines();
        api.setProgress("つながった絵 " + matched + " / " + total);
        api.setScore("せいかい " + score());
        if (matched === total) {
          locked = true;
          msg.textContent = "全部つながりました！";
          later(function () { api.finish(score(), total); }, 650);
        }
      } else {
        mistakes++;
        L1.btn.classList.add("is-wrong");
        R1.btn.classList.add("is-wrong");
        msg.textContent = "おしい！ ちがう組み合わせです。";
        msg.className = "feedback-line is-bad";
        api.setScore("せいかい " + score());
        later(function () {
          L1.btn.classList.remove("is-wrong");
          R1.btn.classList.remove("is-wrong");
        }, 420);
      }
    }

    function drawLines() {
      var brect = board.getBoundingClientRect();
      if (!brect.width) return;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      links.forEach(function (ln) {
        var a = ln.left.getBoundingClientRect();
        var b = ln.right.getBoundingClientRect();
        var x1 = a.right - brect.left, y1 = a.top + a.height / 2 - brect.top;
        var x2 = b.left - brect.left, y2 = b.top + b.height / 2 - brect.top;
        var mx = (x1 + x2) / 2;
        var p = document.createElementNS(NS, "path");
        p.setAttribute("d", "M " + x1.toFixed(1) + " " + y1.toFixed(1) + " C " + mx.toFixed(1) + " " + y1.toFixed(1) + ", " + mx.toFixed(1) + " " + y2.toFixed(1) + ", " + x2.toFixed(1) + " " + y2.toFixed(1));
        p.setAttribute("class", "connect-line");
        p.setAttribute("stroke", ln.color);
        p.setAttribute("pathLength", "100");
        svg.appendChild(p);
      });
    }
    var onResize = function () { drawLines(); };
    window.addEventListener("resize", onResize);

    api.setProgress("つながった絵 0 / " + total);
    api.setScore("せいかい " + total);
    api.body.innerHTML = "";
    api.body.appendChild(board);
    api.body.appendChild(msg);
    return {
      destroy: function () { window.removeEventListener("resize", onResize); }
    };
  }

  /* 6. 🔤 Word Path (Hangul syllable tiles) */
  function gPath(lesson, api) {
    var pool = lesson.vocab.filter(function (v) { return !/\s/.test(v.ko) && Array.from(v.ko).length >= 2 && Array.from(v.ko).length <= 5; });
    var items = shuffle(pool).slice(0, 5);
    var total = items.length;
    var allChars = Array.from(new Set(lesson.vocab.filter(function (v) { return !/\s/.test(v.ko); }).reduce(function (acc, v) { return acc.concat(Array.from(v.ko)); }, [])));
    var qi = 0, firstTry = 0;

    function render() {
      if (qi >= total) { api.finish(firstTry, total); return; }
      var item = items[qi];
      var chars = Array.from(item.ko);
      var built = 0, qMistakes = 0, solved = false;
      api.setProgress((qi + 1) + " / " + total);
      api.setScore("せいかい " + firstTry);

      var prompt = promptBox({ emoji: item.emo, label: "このことばを韓国語で", ja: item.ja, answer: item.ko });
      var hint = h("p", { class: "feedback-line", "aria-live": "polite" }, "音節のタイルを、はじめから順番に押しましょう。");
      var slots = h("div", { class: "path-slots", "aria-label": "できたもじ" });
      var slotEls = chars.map(function () {
        var s = h("span", { class: "path-slot", "aria-hidden": "true" }, "·");
        slots.appendChild(s);
        return s;
      });
      var distract = shuffle(allChars.filter(function (c) { return chars.indexOf(c) === -1; })).slice(0, 2);
      if (distract.length < 2) {
        var extra = shuffle(allChars);
        for (var di = 0; distract.length < 2 && di < extra.length; di++) distract.push(extra[di]);
      }
      var tilesData = shuffle(chars.concat(distract).map(function (ch, idx) { return { ch: ch, id: idx, used: false }; }));
      var tiles = h("div", { class: "path-tiles" });
      tilesData.forEach(function (t) {
        var b = h("button", { class: "path-tile", type: "button", "data-ch": t.ch, lang: "ko" }, t.ch);
        b.addEventListener("click", function () {
          if (solved || t.used) return;
          if (t.ch === chars[built]) {
            t.used = true;
            b.disabled = true;
            b.classList.add("is-used");
            var sl = slotEls[built];
            sl.textContent = t.ch;
            sl.classList.add("is-filled");
            built++;
            if (built === chars.length) {
              solved = true;
              if (qMistakes === 0) firstTry++;
              api.setScore("せいかい " + firstTry);
              hint.textContent = "できた！ " + item.ko + "（" + item.ja + "）";
              hint.className = "feedback-line is-good";
              later(function () { qi++; render(); }, 950);
            } else {
              hint.textContent = "つぎの音節を押しましょう。";
              hint.className = "feedback-line";
            }
          } else {
            qMistakes++;
            b.classList.add("is-wrong");
            hint.textContent = "ちがう音節です。つぎの音を探しましょう。";
            hint.className = "feedback-line is-bad";
            later(function () { b.classList.remove("is-wrong"); }, 420);
          }
        });
        tiles.appendChild(b);
      });

      api.body.innerHTML = "";
      api.body.appendChild(prompt);
      api.body.appendChild(slots);
      api.body.appendChild(tiles);
      api.body.appendChild(hint);
    }
    render();
    return {};
  }

  /* 7. 🎡 Spin the Wheel (pastel SVG wheel, 3 spins) */
  function gWheel(lesson, api) {
    var vItems = shuffle(lesson.vocab.slice()).slice(0, 3).map(function (v) {
      return { type: "vocab", ko: v.ko, ja: v.ja, emo: v.emo, audio: v.audio };
    });
    var sItems = shuffle(lesson.sentences.slice()).slice(0, 3).map(function (s) {
      return { type: "sentence", ko: s.ko, ja: s.ja, situation: s.situation, emo: "💬", audio: s.audio };
    });
    var segs = [];
    for (var si = 0; si < 3; si++) { segs.push(vItems[si]); segs.push(sItems[si]); }
    var COLORS = ["#f6cdc8", "#ffd98f", "#bfe3d8", "#d5cdf6", "#ffd2ad", "#c7e3f4"];
    var NS = "http://www.w3.org/2000/svg";
    var total = 3;
    var spins = 0, correct = 0, spinning = false, awaiting = false, rotation = 0, lastIdx = -1;

    function polar(cx, cy, r, deg) {
      var rad = (deg - 90) * Math.PI / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 320 320");
    svg.setAttribute("class", "wheel-svg");
    svg.setAttribute("aria-hidden", "true");
    var outer = document.createElementNS(NS, "circle");
    outer.setAttribute("cx", "160"); outer.setAttribute("cy", "160"); outer.setAttribute("r", "150");
    outer.setAttribute("fill", "#fffaf3"); outer.setAttribute("stroke", "#f0d7b4"); outer.setAttribute("stroke-width", "6");
    svg.appendChild(outer);
    segs.forEach(function (seg, i) {
      var a1 = i * 60, a2 = (i + 1) * 60;
      var p1 = polar(160, 160, 138, a1), p2 = polar(160, 160, 138, a2);
      var path = document.createElementNS(NS, "path");
      path.setAttribute("d", "M 160 160 L " + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " A 138 138 0 0 1 " + p2[0].toFixed(1) + " " + p2[1].toFixed(1) + " Z");
      path.setAttribute("fill", COLORS[i]);
      path.setAttribute("stroke", "#fffaf3");
      path.setAttribute("stroke-width", "3");
      svg.appendChild(path);
      var mid = a1 + 30;
      var ep = polar(160, 160, 98, mid);
      var emo = document.createElementNS(NS, "text");
      emo.setAttribute("x", ep[0].toFixed(1)); emo.setAttribute("y", ep[1].toFixed(1));
      emo.setAttribute("text-anchor", "middle"); emo.setAttribute("dominant-baseline", "central");
      emo.setAttribute("font-size", "27"); emo.setAttribute("class", "wheel-seg-emo");
      emo.textContent = seg.type === "sentence" ? "💬" : seg.emo;
      svg.appendChild(emo);
      var tp = polar(160, 160, 56, mid);
      var label = document.createElementNS(NS, "text");
      label.setAttribute("x", tp[0].toFixed(1)); label.setAttribute("y", tp[1].toFixed(1));
      label.setAttribute("text-anchor", "middle"); label.setAttribute("dominant-baseline", "central");
      label.setAttribute("font-size", "11.5"); label.setAttribute("class", "wheel-seg-text");
      var raw = seg.ko.replace(/\s+/g, " ");
      label.textContent = raw.length > 6 ? raw.slice(0, 5) + "…" : raw;
      svg.appendChild(label);
    });
    var hubC = document.createElementNS(NS, "circle");
    hubC.setAttribute("cx", "160"); hubC.setAttribute("cy", "160"); hubC.setAttribute("r", "30");
    hubC.setAttribute("fill", "#fffaf3"); hubC.setAttribute("stroke", "#f0d7b4"); hubC.setAttribute("stroke-width", "4");
    svg.appendChild(hubC);
    var hubT = document.createElementNS(NS, "text");
    hubT.setAttribute("x", "160"); hubT.setAttribute("y", "160"); hubT.setAttribute("text-anchor", "middle"); hubT.setAttribute("dominant-baseline", "central"); hubT.setAttribute("font-size", "22");
    hubT.textContent = "🌸";
    svg.appendChild(hubT);

    var wrap = h("div", { class: "wheel-wrap" }, svg, h("div", { class: "wheel-pointer", "aria-hidden": "true" }));
    var spinBtn = h("button", { class: "spin-btn", type: "button" }, "🎡 回す！");
    var resultEl = h("div", { class: "wheel-result" });
    var msg = h("p", { class: "feedback-line", "aria-live": "polite" }, "「回す！」を押してルーレットを回しましょう。");
    api.setProgress("0 / " + total);
    api.setScore("せいかい " + correct);
    api.body.innerHTML = "";
    api.body.appendChild(h("div", { class: "wheel-layout" }, wrap, h("div", { class: "wheel-actions" }, spinBtn)));
    api.body.appendChild(resultEl);
    api.body.appendChild(msg);
    spinBtn.addEventListener("click", spin);

    var spinEndTimer = null;

    function spin() {
      if (spinning || awaiting || spins >= total) return;
      spinning = true;
      spinBtn.disabled = true;
      stopAudio();
      resultEl.innerHTML = "";
      var idx = Math.floor(Math.random() * 6);
      if (idx === lastIdx) idx = (idx + 1) % 6;
      lastIdx = idx;
      spins++;
      api.setProgress(spins + " / " + total);
      msg.textContent = "くるくる…";
      msg.className = "feedback-line";
      var curMod = ((rotation % 360) + 360) % 360;
      var desired = ((-(idx * 60 + 30)) % 360 + 360) % 360;
      var delta = ((desired - curMod) % 360 + 360) % 360;
      rotation += 360 * 5 + delta;
      svg.style.transform = "rotate(" + rotation + "deg)";
      var done = false;
      var finishSpin = function () {
        if (done) return;
        done = true;
        if (spinEndTimer) { cancelLater(spinEndTimer); spinEndTimer = null; }
        spinning = false;
        showChallenge(segs[idx]);
      };
      svg.addEventListener("transitionend", finishSpin, { once: true });
      spinEndTimer = later(finishSpin, 3600);
    }

    function showChallenge(seg) {
      awaiting = true;
      msg.textContent = "止まりました！ お題に答えましょう。";
      msg.className = "feedback-line";
      var options, prompt;
      if (seg.type === "vocab") {
        prompt = promptBox({ label: "ルーレットのお題", ja: "「" + seg.ja + "」を韓国語で言うと？", answer: seg.ko });
        options = shuffle([seg.ko].concat(shuffle(lesson.vocab.filter(function (v) { return v.ko !== seg.ko; })).slice(0, 3).map(function (v) { return v.ko; })));
      } else {
        prompt = h("div", { class: "q-prompt" },
          h("span", { class: "q-label" }, "ルーレットのお題 · 場面：" + seg.situation),
          h("strong", { class: "q-ja" }, "「" + seg.ja + "」を韓国語で言うと？")
        );
        prompt.dataset.answer = seg.ko;
        options = shuffle([seg.ko].concat(shuffle(lesson.sentences.filter(function (s) { return s.ko !== seg.ko; })).slice(0, 3).map(function (s) { return s.ko; })));
      }
      var list = h("div", { class: "choice-list" });
      var fb = h("p", { class: "feedback-line", "aria-live": "polite" }, "");
      options.forEach(function (opt) {
        var b = h("button", { class: "choice-btn", type: "button", lang: "ko" }, opt);
        b.addEventListener("click", function () {
          if (!awaiting) return;
          awaiting = false;
          var ok = (opt === seg.ko);
          if (ok) correct++;
          var all = list.querySelectorAll(".choice-btn");
          for (var i = 0; i < all.length; i++) {
            all[i].disabled = true;
            if (all[i].textContent === seg.ko) all[i].classList.add("is-right");
          }
          if (!ok) b.classList.add("is-bad");
          api.setScore("せいかい " + correct);
          fb.textContent = ok ? ("✔ せいかい！ " + seg.ko) : ("正解は「" + seg.ko + "」です。");
          fb.className = "feedback-line " + (ok ? "is-good" : "is-bad");
          if (spins >= total) {
            later(function () { api.finish(correct, total); }, 1300);
          } else {
            msg.textContent = "あと " + (total - spins) + " 回まわせます。";
            msg.className = "feedback-line";
            spinBtn.disabled = false;
            spinBtn.textContent = "🎡 もう一度回す";
          }
        });
        list.appendChild(b);
      });
      resultEl.innerHTML = "";
      resultEl.appendChild(prompt);
      resultEl.appendChild(list);
      resultEl.appendChild(fb);
    }
    return {};
  }

  var GAME_IMPL = { balloon: gBalloon, build: gBuild, listen: gListen, ox: gOx, connect: gConnect, path: gPath, wheel: gWheel };

  /* ============================================================
     LESSON PAGE
     ============================================================ */
  var currentKey = null;
  var activeRun = null;

  function renderVocab(lesson) {
    var grid = document.getElementById("vocabGrid");
    if (!grid) return;
    grid.innerHTML = "";
    lesson.vocab.forEach(function (v) {
      var btn = h("button", { class: "play-btn", type: "button", "aria-label": v.ko + " を聞く" }, "🔊");
      btn.addEventListener("click", function () { playItem(v.ko, v.audio, btn); });
      var side = h("div", { class: "v-side" }, btn, v.audio ? h("span", { class: "ai-tag" }, "AI音声（練習用）") : null);
      grid.appendChild(h("div", { class: "vocab-card" },
        h("span", { class: "v-emo", "aria-hidden": "true" }, v.emo),
        h("span", { class: "v-text" },
          h("span", { class: "v-ko", lang: "ko" }, v.ko),
          h("span", { class: "v-ja" }, v.ja)
        ),
        side
      ));
    });
  }

  function renderPhrases(lesson) {
    var list = document.getElementById("phraseList");
    if (!list) return;
    list.innerHTML = "";
    lesson.sentences.forEach(function (s, i) {
      var btn = h("button", { class: "play-btn", type: "button", "aria-label": s.ko + " を聞く" }, "🔊");
      btn.addEventListener("click", function () { playItem(s.ko, s.audio, btn); });
      var side = h("div", { class: "p-side" }, btn, s.audio ? h("span", { class: "ai-tag" }, "AI音声（練習用）") : null);
      list.appendChild(h("article", { class: "phrase-card" },
        h("span", { class: "p-num", "aria-hidden": "true" }, pad2(i + 1)),
        h("div", { class: "p-body" },
          h("p", { class: "p-situation" }, "📍 " + s.situation),
          h("p", { class: "p-ko", lang: "ko" }, s.ko),
          h("p", { class: "p-ja" }, s.ja)
        ),
        side
      ));
    });
  }

  function renderMissions(lesson) {
    var ul = document.getElementById("missionList");
    if (!ul) return;
    ul.innerHTML = "";
    var lp = lessonProg(readStore(), lesson.num);
    lesson.missions.forEach(function (m, i) {
      var cb = h("input", { type: "checkbox", id: "mission-" + lesson.num + "-" + i });
      cb.checked = !!lp.missions[i];
      cb.addEventListener("change", function () {
        var all = readStore();
        var cur = lessonProg(all, lesson.num);
        cur.missions[i] = cb.checked;
        all[lesson.num] = { games: cur.games, missions: cur.missions };
        writeStore(all);
        refreshLessonProgress(lesson);
      });
      ul.appendChild(h("li", { class: "mission-item" },
        h("label", null, cb,
          h("span", { class: "mission-text" },
            h("span", { class: "mission-ja" }, m.emoji + " " + m.ja),
            h("span", { class: "mission-ko", lang: "ko" }, m.ko)
          )
        )
      ));
    });
  }

  function setupGameTabs(lesson) {
    var tabs = document.getElementById("gameTabs");
    if (!tabs) return;
    tabs.innerHTML = "";
    lesson.games.forEach(function (k) {
      var def = GAMES[k];
      var state = h("span", { class: "gt-state" }, "未プレイ");
      var tab = h("button", { class: "game-tab", type: "button", role: "tab", "data-game": k, "aria-selected": "false" },
        h("span", { class: "gt-emo", "aria-hidden": "true" }, def.emoji),
        h("span", { class: "gt-text" },
          h("span", { class: "gt-name" }, def.name),
          state
        )
      );
      tab.addEventListener("click", function () { startGame(lesson, k); });
      tabs.appendChild(tab);
    });
  }

  function setupSwitcher(lesson) {
    var sw = document.getElementById("gameSwitcher");
    if (!sw) return;
    sw.innerHTML = "";
    GAME_ORDER.forEach(function (k) {
      var def = GAMES[k];
      var rec = lesson.games.indexOf(k) !== -1;
      var chip = h("button", { class: "switch-chip", type: "button", "data-game": k, "aria-label": def.name + " に切り替える" },
        h("span", { "aria-hidden": "true" }, def.emoji),
        def.name,
        rec ? h("span", { class: "rec-star", title: "おすすめ" }, "★") : null
      );
      chip.addEventListener("click", function () { startGame(lesson, k); });
      sw.appendChild(chip);
    });
  }

  function refreshLessonProgress(lesson) {
    var lp = lessonProg(readStore(), lesson.num);
    var doneCount = lesson.games.filter(function (k) { return !!(lp.games[k] && lp.games[k].done); }).length;
    var allDone = doneCount === lesson.games.length;
    var mg = document.getElementById("miniGames");
    if (mg) mg.textContent = doneCount + " / " + lesson.games.length;
    var mm = document.getElementById("miniMissions");
    if (mm) mm.textContent = lp.missions.filter(Boolean).length + " / 2";
    var badge = document.getElementById("lessonDoneBadge");
    if (badge) badge.hidden = !allDone;
    var stamp = document.getElementById("missionStamp");
    if (stamp) {
      var mc = lp.missions.filter(Boolean).length;
      stamp.classList.toggle("is-complete", mc === 2);
      stamp.textContent = mc === 2 ? "✓ 達成" : "GOAL";
    }
    var tabs = document.querySelectorAll("#gameTabs .game-tab");
    for (var i = 0; i < tabs.length; i++) {
      var tab = tabs[i];
      var k = tab.dataset.game;
      var g = lp.games[k];
      tab.classList.toggle("is-done", !!(g && g.done));
      tab.classList.toggle("is-active", k === currentKey);
      tab.setAttribute("aria-selected", k === currentKey ? "true" : "false");
      var st = tab.querySelector(".gt-state");
      if (st) st.textContent = (g && g.done) ? ("✓ クリア " + g.best + "/" + g.total) : "未プレイ";
    }
    var chips = document.querySelectorAll("#gameSwitcher .switch-chip");
    for (var j = 0; j < chips.length; j++) {
      var chip = chips[j];
      var ck = chip.dataset.game;
      var cg = lp.games[ck];
      chip.classList.toggle("is-active", ck === currentKey);
      chip.classList.toggle("is-done", !!(cg && cg.done));
      if (cg && cg.done && !chip.querySelector(".done-mark")) {
        var dm = h("span", { class: "done-mark", "aria-hidden": "true" }, "✓");
        chip.appendChild(dm);
      }
    }
  }

  function startGame(lesson, key) {
    if (!GAMES[key] || !GAME_IMPL[key]) return;
    stopAudio();
    runSeq++;
    clearRunTimers();
    if (activeRun && typeof activeRun.destroy === "function") {
      try { activeRun.destroy(); } catch (e) {}
    }
    activeRun = null;
    currentKey = key;
    var stage = document.getElementById("gameStage");
    if (!stage) return;
    stage.innerHTML = "";
    stage.dataset.game = key;
    var def = GAMES[key];
    var progEl = h("span", { class: "g-progress" }, "1 / 1");
    var scoreEl = h("span", { class: "g-score" }, "");
    var head = h("div", { class: "g-head" },
      h("div", { class: "g-title" }, def.emoji + " " + def.name),
      h("div", { class: "g-meta" }, progEl, scoreEl)
    );
    var how = h("p", { class: "g-how" }, def.how);
    var gbody = h("div", { class: "g-body" });
    stage.appendChild(head);
    stage.appendChild(how);
    stage.appendChild(gbody);
    var api = {
      lesson: lesson,
      key: key,
      stage: stage,
      body: gbody,
      setProgress: function (t) { progEl.textContent = t; },
      setScore: function (t) { scoreEl.textContent = t; },
      finish: function (score, total) {
        if (api._finished) return;
        api._finished = true;
        finishGame(lesson, key, score, total, api);
      }
    };
    activeRun = GAME_IMPL[key](lesson, api) || {};
    refreshLessonProgress(lesson);
  }

  function finishGame(lesson, key, score, total, api) {
    stopAudio();
    clearRunTimers();
    var all = readStore();
    var cur = lessonProg(all, lesson.num);
    var prev = cur.games[key];
    var best = (prev && typeof prev.best === "number") ? Math.max(prev.best, score) : score;
    cur.games[key] = {
      done: true,
      best: best,
      total: total,
      bestPct: total ? Math.round(best / total * 100) : 0,
      plays: (prev && prev.plays ? prev.plays : 0) + 1,
      at: Date.now()
    };
    all[lesson.num] = { games: cur.games, missions: cur.missions };
    writeStore(all);
    refreshLessonProgress(lesson);

    var pct = total ? score / total : 0;
    var def = GAMES[key];
    var result = h("div", { class: "result-card" },
      h("div", { class: "result-stamp", "aria-hidden": "true" }, "✓"),
      h("h3", null, "クリア！"),
      h("p", { class: "result-score" }, def.emoji + " " + def.name + " · " + total + "問中 " + score + "問 せいかい"),
      h("p", { class: "result-note" }, pct === 1 ? "全問せいかいです！ すばらしいです。" : (pct >= 0.7 ? "よくできました！ もう一度挑戦すると、もっと身につきます。" : "最後までやりきりました！ もう一度ことばを確認してみましょう。")),
      h("p", { class: "result-note" }, "自己ベスト：" + best + " / " + total)
    );
    var again = h("button", { class: "btn btn-primary", type: "button" }, "🔁 もう一度挑戦");
    again.addEventListener("click", function () { startGame(lesson, key); });

    var nextKey = null;
    if (lesson.games.indexOf(key) !== -1) {
      nextKey = lesson.games.find(function (g) { return g !== key && !(cur.games[g] && cur.games[g].done); }) || null;
    } else {
      nextKey = lesson.games.find(function (g) { return !(cur.games[g] && cur.games[g].done); }) || lesson.games[0];
    }
    if (nextKey === key) nextKey = null;
    var nextBtn;
    if (nextKey) {
      nextBtn = h("button", { class: "btn btn-soft", type: "button" }, "次のゲームへ → " + GAMES[nextKey].name);
      nextBtn.addEventListener("click", function () { startGame(lesson, nextKey); });
    } else {
      nextBtn = h("button", { class: "btn btn-soft", type: "button" }, "🔤 ことばにもどる");
      nextBtn.addEventListener("click", function () {
        var v = document.getElementById("vocabSection");
        if (v) v.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    result.appendChild(h("div", { class: "result-actions" }, again, nextBtn));
    api.body.innerHTML = "";
    api.body.appendChild(result);
  }

  function initLesson() {
    var id = body.dataset.lesson;
    var lesson = L[id];
    if (!lesson) return;
    var focusMode = (MODE === "qr" || MODE === "trial");
    if (focusMode) body.classList.add("mode-focus");
    if (MODE === "qr") body.classList.add("mode-qr");
    if (MODE === "trial") {
      body.classList.add("mode-trial");
      var tb = document.getElementById("trialBanner");
      if (tb) tb.hidden = false;
      var tl = document.getElementById("trialLink");
      if (tl && CONFIG.trialUrl) { tl.href = CONFIG.trialUrl; tl.hidden = false; }
    }
    if (focusMode) {
      var soonLinks = document.querySelectorAll(".rp-soon-link");
      for (var i = 0; i < soonLinks.length; i++) soonLinks[i].classList.add("nav-hide");
    }
    initSpeedControls();
    renderVocab(lesson);
    renderPhrases(lesson);
    renderMissions(lesson);
    setupGameTabs(lesson);
    setupSwitcher(lesson);
    var wb = document.getElementById("welcomeBtn");
    if (wb && lesson.welcome) {
      wb.addEventListener("click", function () { playItem(lesson.welcome.ko, lesson.welcome.audio, wb); });
    }
    var lp = lessonProg(readStore(), id);
    var startKey = lesson.games.find(function (g) { return !(lp.games[g] && lp.games[g].done); }) || lesson.games[0];
    startGame(lesson, startKey);
    refreshLessonProgress(lesson);
    window.addEventListener("pageshow", function () { refreshLessonProgress(lesson); });
    window.addEventListener("storage", function () { refreshLessonProgress(lesson); });
  }

  /* ============================================================
     HUB PAGE
     ============================================================ */
  function initHub() {
    var dots = document.getElementById("hubDots");
    if (dots) {
      dots.innerHTML = "";
      LESSON_IDS.forEach(function () { dots.appendChild(document.createElement("i")); });
    }
    function render() {
      var all = readStore();
      var doneTotal = 0;
      LESSON_IDS.forEach(function (id, idx) {
        var lesson = L[id];
        if (!lesson) return;
        var lp = lessonProg(all, id);
        var gDone = lesson.games.filter(function (g) { return !!(lp.games[g] && lp.games[g].done); }).length;
        var done = gDone === lesson.games.length;
        if (done) doneTotal++;
        var card = document.querySelector('[data-lesson-card="' + id + '"]');
        if (card) {
          card.classList.toggle("is-done", done);
          var badge = card.querySelector("[data-done-badge]");
          if (badge) badge.hidden = !done;
          var gd = card.querySelector("[data-games-done]");
          if (gd) gd.textContent = gDone;
          var md = card.querySelector("[data-mission-done]");
          if (md) md.textContent = lp.missions.filter(Boolean).length;
        }
        if (dots && dots.children[idx]) dots.children[idx].classList.toggle("is-done", done);
      });
      var cnt = document.getElementById("hubDoneCount");
      if (cnt) cnt.textContent = doneTotal;
      var bar = document.getElementById("hubBar");
      if (bar) bar.style.width = (LESSON_IDS.length ? Math.round(doneTotal / LESSON_IDS.length * 100) : 0) + "%";
      var pb = document.getElementById("hubProgressBar");
      if (pb) pb.setAttribute("aria-valuenow", String(doneTotal));
      var resetBtn = document.getElementById("resetProgress");
      if (resetBtn) { resetBtn.dataset.armed = "0"; resetBtn.textContent = "記録を消す"; }
    }
    render();
    window.addEventListener("pageshow", render);
    window.addEventListener("storage", render);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) render(); });
    var resetBtn = document.getElementById("resetProgress");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (resetBtn.dataset.armed !== "1") {
          resetBtn.dataset.armed = "1";
          resetBtn.textContent = "もう一度押すと記録を消します";
          later(function () {
            if (resetBtn.dataset.armed === "1") { resetBtn.dataset.armed = "0"; resetBtn.textContent = "記録を消す"; }
          }, 4000);
          return;
        }
        writeStore({});
        try { window.localStorage.removeItem(KEY); } catch (e) {}
        render();
      });
    }
  }

  function boot() {
    if (PAGE === "hub") initHub();
    else if (PAGE === "lesson") initLesson();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
