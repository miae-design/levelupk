/* ソウルさんぽ — passcode gate (AES-256-GCM / Web Crypto + PBKDF2-SHA256).
   This file holds no paid content and no passcode. */
(function () {
  "use strict";

  var cfg = window.SQ_GATE || {};
  var STORE_KEY = "sq_passcode_v1";
  var MSG_WRONG = "パスコードが正しくありません。";
  var MSG_NETWORK = "読み込みに失敗しました。通信環境をご確認のうえ、もう一度お試しください。";
  var MSG_EMPTY = "パスコードを入力してください。";
  var MSG_SECURE = "このページはHTTPSの接続でご利用ください。";

  var form = document.getElementById("gateForm");
  var input = document.getElementById("gateInput");
  var btn = document.getElementById("gateBtn");
  var errEl = document.getElementById("gateError");
  var statusEl = document.getElementById("gateStatus");

  var busy = false;
  var payloadPromise = null;
  var secureOk = !!(window.crypto && window.crypto.subtle && window.TextEncoder && window.TextDecoder);

  function setError(msg) {
    if (!msg) { errEl.hidden = true; errEl.textContent = ""; return; }
    errEl.textContent = msg;
    errEl.hidden = false;
  }
  function setStatus(msg) { statusEl.textContent = msg || ""; }
  function setBusy(b) {
    busy = b;
    btn.disabled = b;
    input.disabled = b;
    btn.textContent = b ? "確認中…" : "ロック解除";
  }

  /* Accept lowercase / full-width input: NFKC + strip spaces + upper-case. */
  function normPass(s) {
    s = String(s == null ? "" : s);
    try { s = s.normalize("NFKC"); } catch (e) {}
    return s.replace(/[\s\u3000]+/g, "").toUpperCase();
  }

  function parsePayload(buf) {
    var u8 = new Uint8Array(buf);
    if (u8.length < 36 + 16) throw new Error("bad-payload");
    if (u8[0] !== 0x53 || u8[1] !== 0x51 || u8[2] !== 0x45 || u8[3] !== 0x31) throw new Error("bad-payload"); /* "SQE1" */
    var iter = (((u8[4] << 24) >>> 0) + (u8[5] << 16) + (u8[6] << 8) + u8[7]);
    if (iter < 1) throw new Error("bad-payload");
    return {
      iter: iter,
      salt: u8.slice(8, 24),
      iv: u8.slice(24, 36),
      ct: u8.slice(36)
    };
  }

  function decrypt(pass, buf) {
    var p = parsePayload(buf);
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: p.salt, iterations: p.iter, hash: "SHA-256" },
          base,
          { name: "AES-GCM", length: 256 },
          false,
          ["decrypt"]
        );
      })
      .then(function (key) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: p.iv, tagLength: 128 }, key, p.ct);
      })
      .then(function (plain) {
        return new TextDecoder("utf-8").decode(plain);
      });
  }

  function loadPayload() {
    if (!payloadPromise) {
      payloadPromise = fetch(cfg.payload, { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("http-" + r.status);
        return r.arrayBuffer();
      });
    }
    return payloadPromise;
  }

  function render(html) {
    document.open();
    document.write(html);
    document.close();
  }

  function unlock(rawPass, fromStore) {
    if (busy) return;
    if (!secureOk) { setError(MSG_SECURE); return; }
    var pass = normPass(rawPass);
    if (!pass) {
      if (!fromStore) setError(MSG_EMPTY);
      return;
    }
    setBusy(true);
    setError("");
    setStatus("確認中…");

    loadPayload().then(function (buf) {
      return decrypt(pass, buf).then(function (html) {
        return { ok: true, html: html };
      }, function () {
        return { ok: false, wrong: true };
      });
    }, function () {
      payloadPromise = null; /* allow a retry on the next tap */
      return { ok: false, wrong: false };
    }).then(function (res) {
      if (res.ok) {
        try { localStorage.setItem(STORE_KEY, pass); } catch (e) {}
        setStatus("");
        render(res.html);
        return;
      }
      setBusy(false);
      setStatus("");
      if (res.wrong) {
        if (fromStore) { try { localStorage.removeItem(STORE_KEY); } catch (e) {} }
        setError(MSG_WRONG);
        try { input.select(); } catch (e) {}
        if (!fromStore) { try { input.focus(); } catch (e) {} }
      } else {
        setError(MSG_NETWORK);
      }
    });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (busy) return;
    unlock(input.value, false);
  });
  input.addEventListener("input", function () {
    if (!errEl.hidden && errEl.textContent === MSG_WRONG) setError("");
  });

  var stored = null;
  try { stored = localStorage.getItem(STORE_KEY); } catch (e) {}
  if (stored) {
    unlock(stored, true);
  } else if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
    try { input.focus(); } catch (e) {}
  }
})();
