/* tacnghiep.dev: mã hóa từng bản ghi của không gian cá nhân.
   Từ 2026-12-16: khóa dữ liệu của mỗi không gian do máy chủ giữ (để Claude và các thiết bị của chủ tài khoản dùng được), máy chủ đọc được dữ liệu.
   Phần dưới đây là cách cũ (khóa bọc bằng mật khẩu), chỉ còn dùng để mở dữ liệu cũ một lần rồi chuyển sang cách mới.
   - Khóa dữ liệu: AES-256-GCM, sinh ngẫu nhiên trên máy người dùng.
   - Khóa dữ liệu được bọc (AES-256-GCM) bằng khóa dẫn xuất từ mật khẩu dữ liệu (PBKDF2-SHA-256, 600.000 vòng, muối ngẫu nhiên)
     và bằng mã khôi phục 120 bit (PBKDF2-SHA-256, 200.000 vòng). Máy chủ chỉ giữ hai bản bọc này.
   - Mỗi bản ghi: IV 96 bit ngẫu nhiên; dữ liệu phụ (AAD) là đường dẫn bản ghi, nên máy chủ không đổi chỗ được bản ghi.
   - "Ghi nhớ trên thiết bị này": giữ khóa dạng không xuất được (non-extractable) trong IndexedDB của trình duyệt. */
(function () {
  "use strict";
  var S = crypto.subtle, te = new TextEncoder(), td = new TextDecoder();
  var ITER = 600000, ITER_R = 200000, DB = "tn-e2ee", ST = "keys";
  function b64(buf) { var u = new Uint8Array(buf), s = ""; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  function ub64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function rnd(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  function kek(secret, salt, it) {
    return S.importKey("raw", te.encode(String(secret).normalize("NFC")), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return S.deriveKey({ name: "PBKDF2", salt: salt, iterations: it, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["wrapKey", "unwrapKey"]);
    });
  }
  function wrap(dek, secret, it) {
    var salt = rnd(16), iv = rnd(12);
    return kek(secret, salt, it).then(function (k) { return S.wrapKey("raw", dek, k, { name: "AES-GCM", iv: iv }); })
      .then(function (w) { return { salt: b64(salt), iv: b64(iv), w: b64(w), it: it }; });
  }
  function unwrap(box, secret, extractable) {
    return kek(secret, ub64(box.salt), box.it).then(function (k) {
      return S.unwrapKey("raw", ub64(box.w), k, { name: "AES-GCM", iv: ub64(box.iv) }, { name: "AES-GCM", length: 256 }, !!extractable, ["encrypt", "decrypt"]);
    });
  }
  function enc(key, aad, obj) {
    var iv = rnd(12);
    return S.encrypt({ name: "AES-GCM", iv: iv, additionalData: te.encode(aad) }, key, te.encode(JSON.stringify(obj)))
      .then(function (c) { return { __e: 1, iv: b64(iv), c: b64(c) }; });
  }
  function dec(key, aad, rec) {
    return S.decrypt({ name: "AES-GCM", iv: ub64(rec.iv), additionalData: te.encode(aad) }, key, ub64(rec.c))
      .then(function (p) { return JSON.parse(td.decode(p)); });
  }
  // tệp đính kèm (ảnh, ghi âm, PDF): khóa thẳng các byte, không qua JSON, để bản mã không phình to
  function encBytes(key, aad, bytes) {
    var iv = rnd(12);
    return S.encrypt({ name: "AES-GCM", iv: iv, additionalData: te.encode(aad) }, key, bytes)
      .then(function (c) { return { __e: 1, iv: b64(iv), c: b64(c) }; });
  }
  function decBytes(key, aad, rec) {
    return S.decrypt({ name: "AES-GCM", iv: ub64(rec.iv), additionalData: te.encode(aad) }, key, ub64(rec.c)).then(function (p) { return new Uint8Array(p); });
  }
  var A32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // bỏ I, O, 0, 1 cho dễ chép tay
  function recoveryCode() { // 24 ký tự x 5 bit = 120 bit
    var u = rnd(24), s = ""; for (var i = 0; i < 24; i++) { s += A32[u[i] & 31]; if (i % 4 === 3 && i < 23) s += "-"; } return s;
  }
  function normCode(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function check(key) { return enc(key, "chk", { ok: "tacnghiep" }); }
  function verify(key, kb) { return dec(key, "chk", kb.chk).then(function (o) { if (!o || o.ok !== "tacnghiep") throw new Error("sai khóa"); return key; }); }
  // tạo khóa mới: trả về hộp khóa để gửi máy chủ, khóa dùng ngay, và mã khôi phục cho người dùng chép lại
  function create(pass) {
    var code = recoveryCode();
    return S.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]).then(function (dek) {
      return Promise.all([wrap(dek, pass, ITER), wrap(dek, normCode(code), ITER_R), check(dek), S.exportKey("raw", dek)]).then(function (r) {
        return S.importKey("raw", r[3], { name: "AES-GCM" }, false, ["encrypt", "decrypt"]).then(function (k) {
          return { kb: { v: 1, p: r[0], r: r[1], chk: r[2] }, key: k, code: code };
        });
      });
    });
  }
  // chuyển sang khóa do máy chủ giữ: mở khóa dữ liệu một lần (dạng xuất được) để gửi lên máy chủ; trả về khóa dùng ngay (không xuất được) và bản gửi đi
  function escrow(kb, secret, useCode) {
    return unwrap(useCode ? kb.r : kb.p, useCode ? normCode(secret) : secret, true).then(function (dek) {
      return verify(dek, kb).then(function () { return S.exportKey("raw", dek); }).then(function (raw) {
        return importRaw(b64(raw)).then(function (k) { return { key: k, raw: b64(raw) }; });
      });
    });
  }
  function importRaw(s) { return S.importKey("raw", ub64(s), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]); }
  function openWithPass(kb, pass) { return unwrap(kb.p, pass, false).then(function (k) { return verify(k, kb); }); }
  function openWithCode(kb, code) { return unwrap(kb.r, normCode(code), false).then(function (k) { return verify(k, kb); }); }
  // đổi mật khẩu dữ liệu: mở bằng mật khẩu cũ hoặc mã khôi phục, bọc lại bằng mật khẩu mới; khóa dữ liệu và mã khôi phục giữ nguyên
  function rewrap(kb, oldSecret, useCode, newPass) {
    var box = useCode ? kb.r : kb.p, sec = useCode ? normCode(oldSecret) : oldSecret;
    return unwrap(box, sec, true).then(function (dek) {
      return verify(dek, kb).then(function () { return wrap(dek, newPass, ITER); }).then(function (p) { return { v: 1, p: p, r: kb.r, chk: kb.chk }; });
    });
  }
  function idb() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error("no idb"));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function idbDo(mode, fn) { return idb().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction(ST, mode), q = fn(t.objectStore(ST)); t.oncomplete = function () { ok(q && q.result); d.close(); }; t.onerror = function () { no(t.error); d.close(); }; }); }); }
  function remember(tid, key) { return idbDo("readwrite", function (s) { return s.put(key, tid); }).catch(function () { }); }
  function recall(tid) { return idbDo("readonly", function (s) { return s.get(tid); }).catch(function () { return null; }); }
  function forget() { return idbDo("readwrite", function (s) { return s.clear(); }).catch(function () { }); }
  window.TNE2E = { create: create, escrow: escrow, importRaw: importRaw, recoveryCode: recoveryCode, openWithPass: openWithPass, openWithCode: openWithCode, rewrap: rewrap, enc: enc, dec: dec, encBytes: encBytes, decBytes: decBytes, b64: b64, ub64: ub64, verify: verify,
    isEnc: function (d) { return !!d && d.__e === 1 && typeof d.iv === "string" && typeof d.c === "string"; },
    remember: remember, recall: recall, forget: forget, normCode: normCode, ITER: ITER };
})();
