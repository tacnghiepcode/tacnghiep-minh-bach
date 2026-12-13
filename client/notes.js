/* Tác nghiệp: Ghi chú
   Mỗi ghi chú lưu riêng trên máy chủ. Không gian cá nhân thì tiêu đề, nội dung, ảnh, tệp và bản ghi âm
   được mã hóa bằng khóa của không gian (máy chủ giữ); tìm kiếm chạy trên máy sau khi mở khóa. */
(function () {
  "use strict";
  var S = window.TNSEC;
  if (!S) return;
  var D = document;
  function el(tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function vnDate(iso) { if (!iso) return ""; var d = new Date(iso); if (isNaN(d)) return ""; var t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
    if (ymd(d) === ymd(t)) return pad(d.getHours()) + ":" + pad(d.getMinutes());
    if (ymd(d) === ymd(y)) return "Hôm qua";
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + (d.getFullYear() !== t.getFullYear() ? "/" + d.getFullYear() : ""); }
  function fullDate(iso) { var d = new Date(iso); return isNaN(d) ? "" : pad(d.getHours()) + ":" + pad(d.getMinutes()) + " ngày " + pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function size(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB"; }
  function rid() { var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]; }).join(""); }
  function fold(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase(); }
  function toast(t, b) { if (window.tnApp) window.tnApp.toast(t, b || ""); else alert(t + (b ? "\n" + b : "")); }
  function tid() { return window.TN_TID || ""; }
  function canWrite() { return ["owner", "admin", "member"].indexOf(window.TN_ROLE || "") >= 0; }
  var A = { m: function (id) { return "note:" + tid() + ":" + id + ":m"; }, b: function (id) { return "note:" + tid() + ":" + id + ":b"; },
    f: function (n, f) { return "notef:" + tid() + ":" + n + ":" + f; }, s: function () { return "noteset:" + tid(); } };

  /* ---------- lọc nội dung: chỉ giữ thẻ và thuộc tính an toàn ---------- */
  var TAGS = { P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, DEL: 1, H1: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, PRE: 1, CODE: 1, A: 1, HR: 1,
    TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, IMG: 1, DIV: 1, SPAN: 1, MARK: 1, SUB: 1, SUP: 1 };
  var DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, SVG: 1, MATH: 1, TEMPLATE: 1, NOSCRIPT: 1, HEAD: 1, TITLE: 1, META: 1, LINK: 1, FORM: 1, INPUT: 1, BUTTON: 1, SELECT: 1, TEXTAREA: 1, AUDIO: 1, VIDEO: 1, SOURCE: 1, CANVAS: 1 };
  var CLS = { ck: 1, att: 1, aud: 1, hl: 1, nl: 1 };
  var IDRX = /^[A-Za-z0-9_-]{6,40}$/;
  function safeHref(h) { h = String(h || "").trim(); return /^(https?:|mailto:|tel:)/i.test(h) ? h.slice(0, 2000) : ""; }
  function clean(html) {
    var t = D.createElement("template"); t.innerHTML = String(html || "");
    var out = D.createElement("div");
    (function walk(src, dst) {
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) { dst.appendChild(D.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName.toUpperCase();
        if (DROP[tag]) return;
        if (!TAGS[tag]) { walk(n, dst); return; }
        var e = D.createElement(tag.toLowerCase());
        var cls = String(n.getAttribute("class") || "").split(/\s+/).filter(function (c) { return CLS[c]; });
        if (cls.length) e.className = cls.join(" ");
        if (tag === "A") {
          var nid = n.getAttribute("data-n") || "";
          if (cls.indexOf("att") >= 0) { ["data-f", "data-n", "data-t", "data-s"].forEach(function (k) { var v = n.getAttribute(k); if (v) e.setAttribute(k, v.slice(0, 200)); }); if (!IDRX.test(e.getAttribute("data-f") || "")) return; e.setAttribute("contenteditable", "false"); }
          else if (cls.indexOf("nl") >= 0 && IDRX.test(nid)) e.setAttribute("data-n", nid);
          else { var h = safeHref(n.getAttribute("href")); if (h) { e.setAttribute("href", h); e.setAttribute("rel", "noopener noreferrer"); e.setAttribute("target", "_blank"); } }
        }
        if (tag === "IMG") { var f = n.getAttribute("data-f") || ""; if (!IDRX.test(f)) return; e.setAttribute("data-f", f); var al = n.getAttribute("alt"); if (al) e.setAttribute("alt", al.slice(0, 200)); var oc = n.getAttribute("data-ocr"); if (oc) e.setAttribute("data-ocr", oc.slice(0, 20000)); }
        if (tag === "DIV" && cls.indexOf("aud") >= 0) { ["data-f", "data-n", "data-t"].forEach(function (k) { var v = n.getAttribute(k); if (v) e.setAttribute(k, v.slice(0, 200)); }); if (!IDRX.test(e.getAttribute("data-f") || "")) return; e.setAttribute("contenteditable", "false"); e.textContent = "Bản ghi âm"; dst.appendChild(e); return; }
        if (tag === "LI") { var c = n.getAttribute("data-c"); if (c === "0" || c === "1") e.setAttribute("data-c", c); }
        if (tag === "TD" || tag === "TH") { var cs = Number(n.getAttribute("colspan")); if (cs > 1 && cs < 20) e.setAttribute("colspan", String(cs)); }
        dst.appendChild(e);
        if (tag !== "IMG" && tag !== "BR" && tag !== "HR") walk(n, e);
      });
    })(t.content, out);
    return out.innerHTML;
  }
  function textOf(html) { var t = D.createElement("template"); t.innerHTML = html || ""; t.content.querySelectorAll("li,p,div,h1,h2,h3,br,tr,blockquote,pre").forEach(function (n) { n.appendChild(D.createTextNode(" ")); }); return (t.content.textContent || "").replace(/\s+/g, " ").trim(); }
  function findText(html) { var t = D.createElement("template"); t.innerHTML = html || ""; var o = Array.prototype.map.call(t.content.querySelectorAll("img[data-ocr]"), function (i) { return i.getAttribute("data-ocr"); }).join(" "); return (textOf(html) + (o ? " " + o : "")).replace(/\s+/g, " ").trim(); }
  function stats(html) { var t = D.createElement("template"); t.innerHTML = html || ""; var li = t.content.querySelectorAll("ul.ck li"), d = 0; li.forEach(function (x) { if (x.getAttribute("data-c") === "1") d++; });
    return { ck: [d, li.length], img: t.content.querySelectorAll("img[data-f]").length, att: t.content.querySelectorAll("a.att,div.aud").length,
      links: Array.prototype.map.call(t.content.querySelectorAll("a.nl[data-n]"), function (a) { return a.getAttribute("data-n"); }) }; }

  /* ---------- dữ liệu ---------- */
  var st = { rev: -1, notes: {}, bodies: {}, set: { nb: [], ss: [], tp: [] }, used: 0, quota: 0, enc: false, loaded: false, allBodies: false },
    ui = { filter: { k: "all" }, q: "", sort: "u", cur: null, pane: "list", dirty: false, saving: null, base: 0, timer: 0, urls: {} };
  function api(p, b) { return S.api(p, b); }
  function sealM(id, m) { return S.seal(A.m(id), m); }
  function openM(id, rec) { return S.open(A.m(id), rec).catch(function () { return { t: "(Không mở được ghi chú này)", err: 1 }; }); }
  function load(force) {
    return S.ready().then(function () { return api("/notes/index" + (force || st.rev < 0 ? "" : "?rev=" + st.rev)); }).then(function (j) {
      if (j.same) return false;
      st.rev = j.rev; st.used = j.used; st.quota = j.quota; st.enc = j.enc;
      var seen = {};
      return Promise.all(j.notes.map(function (n) {
        seen[n.id] = 1; var old = st.notes[n.id];
        if (old && old.v === n.v) { old.sb = n.sb; return null; }
        return openM(n.id, n.m).then(function (m) { st.notes[n.id] = { id: n.id, v: n.v, u: n.u, sb: n.sb, m: m }; if (old && st.bodies[n.id] && st.bodies[n.id].v !== n.v) delete st.bodies[n.id]; });
      })).then(function () {
        Object.keys(st.notes).forEach(function (id) { if (!seen[id]) { delete st.notes[id]; delete st.bodies[id]; } });
        return j.set ? S.open(A.s(), j.set).catch(function () { return null; }) : null;
      }).then(function (s) { if (s) st.set = Object.assign({}, s, { nb: s.nb || [], ss: s.ss || [], tp: s.tp || [] }); st.loaded = true; purgeTrash(); return true; });
    });
  }
  function getBodies(ids) {
    ids = ids.filter(function (id) { return st.notes[id] && !(st.bodies[id] && st.bodies[id].v === st.notes[id].v); });
    var groups = [], g = [], sum = 0;
    ids.forEach(function (id) { var s = st.notes[id].sb || 0; if (g.length && (g.length >= 40 || sum + s > 2500000)) { groups.push(g); g = []; sum = 0; } g.push(id); sum += s; });
    if (g.length) groups.push(g);
    return groups.reduce(function (p, grp) {
      return p.then(function () { return api("/notes/body?ids=" + grp.join(",")); }).then(function (j) {
        return Promise.all(Object.keys(j.bodies).map(function (id) { var x = j.bodies[id];
          return (x.b ? S.open(A.b(id), x.b) : Promise.resolve({ h: "" })).then(function (b) { st.bodies[id] = { v: x.v, h: clean(b.h || ""), f: b.f || [] }; }, function () { st.bodies[id] = { v: x.v, h: "<p>(Không mở được nội dung ghi chú này)</p>", f: [], err: 1 }; });
        }));
      });
    }, Promise.resolve());
  }
  function loadAll() { if (st.allBodies) return Promise.resolve(); return getBodies(Object.keys(st.notes)).then(function () { st.allBodies = true; }); }
  function saveSet() {
    if (S.bad(JSON.stringify(st.set))) return Promise.reject(new Error("Không lưu nội dung có dấu độ mật lên phần mềm."));
    return S.seal(A.s(), st.set).then(function (s) { return api("/notes/set", { s: s }); }).then(function (j) { st.rev = j.rev; });
  }
  function putNote(id, m, h, base) {
    var payload = JSON.stringify(m) + (h || "");
    if (S.bad(payload)) return Promise.reject(new Error("Không lưu nội dung có dấu độ mật (mật, tối mật, tuyệt mật) lên phần mềm."));
    var bodyP = h === undefined ? Promise.resolve(undefined) : S.seal(A.b(id), { h: h });
    return Promise.all([sealM(id, m), bodyP]).then(function (r) {
      var o = { id: id, m: r[0], base: base };
      if (r[1] !== undefined) o.b = r[1];
      if (base === undefined) delete o.base;
      return api("/notes/put", o);
    }).then(function (j) {
      var n = st.notes[id] = st.notes[id] || { id: id };
      n.v = j.v; n.u = j.u; n.m = m; st.used = j.used; st.rev = j.rev;
      if (h !== undefined) { st.bodies[id] = { v: j.v, h: h }; n.sb = h.length; } else if (st.bodies[id]) st.bodies[id].v = j.v;
      return j;
    });
  }
  function metaPatch(id, patch) { var n = st.notes[id]; if (!n) return Promise.resolve(); var m = Object.assign({}, n.m, patch); return putNote(id, m, undefined, n.v).then(function () { paint(); }, err); }
  function purgeTrash() {
    if (!canWrite()) return;
    var lim = Date.now() - 30 * 864e5;
    Object.keys(st.notes).forEach(function (id) { var m = st.notes[id].m; if (m.tr && m.tr < lim) api("/notes/del", { id: id }).then(function (j) { delete st.notes[id]; driveGone(j.drive, id); }, function () { }); });
  }
  function err(e) {
    if (e && e.drive) return toast("Cần mở quyền Google Drive", "Bấm Mở từ Drive hoặc nút Google Drive ở danh mục bên trái.");
    toast("Chưa lưu được", (e && e.message ? e.message : "Thử lại sau ít phút.") + (e && e.j && e.j.quota && driveAvail() && !st.set.gd ? " Có thể bật lưu ảnh, tệp vào Google Drive của bạn ở danh mục bên trái." : ""));
  }

  /* ---------- tệp, ảnh, ghi âm ---------- */
  var MAXF = 1200000, MAXD = 50e6, MAXP = 10e6, PART = 1e6; // MAXP: tài khoản cá nhân đã mã hóa lưu tệp lớn trên máy chủ bằng cách chia phần, mỗi phần khóa riêng
  function bigOk() { return S.on() && window.TN_KIND === "personal"; }
  function maxFile() { return driveOn() ? MAXD : bigOk() ? MAXP : MAXF; }
  function maxLabel() { return driveOn() ? "50 MB" : bigOk() ? "10 MB" : "1,2 MB"; }
  function tooBig() { return driveOn() ? "Tệp lớn hơn 50 MB. Hãy nén hoặc chia nhỏ tệp." : bigOk() ? "Tệp lớn hơn 10 MB. Hãy nén hoặc chia nhỏ tệp, hoặc bật lưu tệp vào Google Drive ở danh mục bên trái (tới 50 MB)." : "Tệp lớn hơn 1,2 MB. Hãy nén hoặc chia nhỏ tệp."; }
  function upFile(noteId, bytes, mime, name) {
    if (bytes.length > maxFile()) return Promise.reject(new Error(tooBig()));
    var fid = rid(), aad = A.f(noteId, fid);
    var go = driveOn()
      ? S.sealBytes(aad, bytes).then(function (rec) { return driveUp(fid, packRec(rec)); })
        .then(function (gid) { return S.seal(aad + ":g", { g: gid, s: bytes.length }); }).then(function (d) { return api("/notes/file", { n: noteId, fid: fid, d: d, x: "g" }); })
      : bytes.length > MAXF ? upParts(noteId, fid, aad, bytes)
      : S.sealBytes(aad, bytes).then(function (d) { return api("/notes/file", { n: noteId, fid: fid, d: d }); });
    return go.then(function (j) { st.used = j.used; return { id: fid, n: name, t: mime, s: bytes.length }; });
  }
  function upParts(noteId, fid, aad, bytes) { // tệp lớn: chia phần 1 MB, khóa từng phần trên máy rồi gửi lần lượt; xong mới gửi phiếu ghép
    var N = Math.ceil(bytes.length / PART), i = 0, used;
    function next() {
      if (i >= N) return S.seal(aad + ":m", { p: N, s: bytes.length }).then(function (d) { return api("/notes/file", { n: noteId, fid: fid, d: d, x: "m", N: N }); });
      var k = i++;
      return S.sealBytes(aad + ":p" + k, bytes.subarray(k * PART, Math.min(bytes.length, (k + 1) * PART))).then(function (d) { return api("/notes/file", { n: noteId, fid: fid, d: d, x: "p", i: k, N: N }); }).then(function (j) { used = j.used; return next(); });
    }
    return next().catch(function (e) { api("/notes/fdel", { n: noteId, fid: fid }).catch(function () { }); throw e; }); // gửi dở thì xóa các phần đã gửi
  }
  function getBytes(noteId, fid) { // tệp trên máy chủ hoặc trên Drive của người dùng; mở khóa trên máy này
    var aad = A.f(noteId, fid);
    return api("/notes/file?n=" + noteId + "&fid=" + fid).then(function (j) {
      if (j.x === "m") return S.open(aad + ":m", j.d).then(function (mf) {
        var out = new Uint8Array(mf.s), off = 0, k = 0;
        function part() { if (k >= mf.p) return out; var q = k++; return api("/notes/file?n=" + noteId + "&fid=" + fid + "&i=" + q).then(function (x) { return S.openBytes(aad + ":p" + q, x.d); }).then(function (b) { out.set(b, off); off += b.length; return part(); }); }
        return part();
      });
      if (j.x !== "g") return S.openBytes(aad, j.d);
      return S.open(aad + ":g", j.d).then(function (ref) { return driveGet(ref.g); }).then(function (b) { return S.openBytes(aad, unpackRec(b)); });
    });
  }
  function fileUrl(noteId, fid, mime) {
    var k = noteId + ":" + fid; if (ui.urls[k]) return Promise.resolve(ui.urls[k]);
    return getBytes(noteId, fid).then(function (b) { var u = URL.createObjectURL(new Blob([b], { type: mime || "application/octet-stream" })); ui.urls[k] = u; return u; });
  }

  /* ---------- Google Drive của chính người dùng: tệp đã khóa trên máy rồi mới gửi lên, Google không đọc được ---------- */
  var GD = { tok: "", exp: 0, cid: null, hint: "", wait: null, folder: "" }, GAPI = "https://www.googleapis.com";
  function driveAvail() { return st.enc && window.TN_KIND === "personal" && canWrite(); }
  function driveOn() { return driveAvail() && !!st.set.gd; }
  function needDrive() { return Object.assign(new Error("Cần mở quyền Google Drive"), { drive: true }); }
  function prepDrive() { // lấy sẵn mã ứng dụng Google để khi bấm thì mở được cửa sổ cấp quyền ngay
    if (GD.cid !== null) return Promise.resolve(GD.cid);
    return Promise.all([fetch("/api/config", { credentials: "same-origin" }).then(function (r) { return r.json(); }), fetch("/api/me", { credentials: "same-origin" }).then(function (r) { return r.json(); }).catch(function () { return {}; })])
      .then(function (x) { GD.cid = x[0].googleClientId || ""; GD.hint = x[1].email || ""; return GD.cid; }, function () { return ""; });
  }
  function driveToken(interactive) {
    if (GD.tok && Date.now() < GD.exp - 60000) return Promise.resolve(GD.tok);
    if (!interactive) return Promise.reject(needDrive());
    if (GD.wait) return GD.wait;
    var state = rid() + rid(), w = window.open("about:blank", "tnDrive", "width=520,height=660");
    if (!w) return Promise.reject(new Error("Trình duyệt đã chặn cửa sổ cấp quyền. Hãy cho phép cửa sổ bật lên cho trang này rồi thử lại."));
    GD.wait = prepDrive().then(function (cid) {
      if (!cid) { w.close(); throw new Error("Chưa cấu hình đăng nhập Google"); }
      var q = new URLSearchParams({ client_id: cid, redirect_uri: location.origin + "/drive-cb", response_type: "token", scope: "https://www.googleapis.com/auth/drive.file", state: state });
      if (GD.hint) q.set("login_hint", GD.hint);
      w.location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + q;
      return new Promise(function (ok, no) {
        var bc = null, done = false, t = setTimeout(function () { fin(null, new Error("Chưa nhận được quyền Drive. Thử lại.")); }, 300000);
        function fin(tok, e) { if (done) return; done = true; clearTimeout(t); try { bc && bc.close(); } catch (x) { } window.removeEventListener("message", onMsg); if (tok) ok(tok); else no(e); }
        function take(m) {
          if (!m || m.tn !== "drive" || m.state !== state) return;
          if (!m.token) return fin(null, new Error(m.error === "access_denied" ? "Bạn chưa đồng ý cấp quyền Drive." : "Chưa cấp được quyền Drive."));
          GD.tok = m.token; GD.exp = Date.now() + (m.exp || 3600) * 1000; fin(m.token); setTimeout(driveGc, 500);
        }
        function onMsg(e) { if (e.origin === location.origin) take(e.data); }
        try { bc = new BroadcastChannel("tn-drive"); bc.onmessage = function (e) { take(e.data); }; } catch (x) { }
        window.addEventListener("message", onMsg);
      });
    }).then(function (tok) { GD.wait = null; return tok; }, function (e) { GD.wait = null; throw e; });
    return GD.wait;
  }
  function gfetch(url, init) {
    return driveToken(false).then(function (tok) {
      init = init || {}; init.headers = Object.assign({ authorization: "Bearer " + tok }, init.headers || {});
      return fetch(url, init).then(function (r) {
        if (r.status === 401) { GD.tok = ""; throw needDrive(); }
        if (r.status === 404) throw new Error("Tệp không còn trên Google Drive");
        if (r.status === 403) throw new Error("Google Drive từ chối: có thể Drive đã đầy hoặc chưa cấp đủ quyền");
        if (!r.ok && r.status !== 204) throw new Error("Google Drive báo lỗi " + r.status);
        return r;
      });
    });
  }
  function driveFolder() {
    if (GD.folder || st.set.gf) return Promise.resolve(GD.folder || st.set.gf);
    var name = "Tác nghiệp - tệp đã khóa", mt = "application/vnd.google-apps.folder";
    return gfetch(GAPI + "/drive/v3/files?spaces=drive&fields=files(id)&q=" + encodeURIComponent("name='" + name + "' and mimeType='" + mt + "' and trashed=false")).then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.files && j.files[0]) return j.files[0].id;
        return gfetch(GAPI + "/drive/v3/files?fields=id", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name, mimeType: mt, description: "Ảnh, tệp và ghi âm của Tác nghiệp, đã khóa. Đừng sửa các tệp trong thư mục này." }) }).then(function (r) { return r.json(); }).then(function (x) { return x.id; });
      }).then(function (id) { GD.folder = id; return id; });
  }
  function packRec(rec) { var iv = window.TNE2E.ub64(rec.iv), c = window.TNE2E.ub64(rec.c), o = new Uint8Array(iv.length + c.length); o.set(iv, 0); o.set(c, iv.length); return o; }
  function unpackRec(b) { return { __e: 1, iv: window.TNE2E.b64(b.subarray(0, 12)), c: window.TNE2E.b64(b.subarray(12)) }; }
  function driveUp(fid, bytes) {
    return driveFolder().then(function (folder) {
      var bd = "tn" + rid(), meta = JSON.stringify({ name: "tn-" + fid, parents: [folder], mimeType: "application/octet-stream" });
      var body = new Blob(["--" + bd + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + meta + "\r\n--" + bd + "\r\nContent-Type: application/octet-stream\r\n\r\n", bytes, "\r\n--" + bd + "--"]);
      return gfetch(GAPI + "/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: { "content-type": "multipart/related; boundary=" + bd }, body: body });
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.id) throw new Error("Google Drive không trả mã tệp"); return j.id; });
  }
  function driveGet(gid) { return gfetch(GAPI + "/drive/v3/files/" + encodeURIComponent(gid) + "?alt=media").then(function (r) { return r.arrayBuffer(); }).then(function (a) { return new Uint8Array(a); }); }
  function gcKey() { return "tn-gd-gc:" + tid(); }
  function driveGone(list, noteId) { // sau khi xóa trên máy chủ: xóa tệp tương ứng trên Drive, chưa xóa được thì để dành lần sau
    if (!list || !list.length) return;
    Promise.all(list.map(function (x) { return S.open(A.f(noteId, x.fid) + ":g", x.d).then(function (r) { return r.g; }, function () { return null; }); })).then(function (ids) {
      var q = []; try { q = JSON.parse(localStorage.getItem(gcKey()) || "[]"); } catch (e) { }
      ids.forEach(function (g) { if (g && q.indexOf(g) < 0) q.push(g); });
      try { localStorage.setItem(gcKey(), JSON.stringify(q.slice(-2000))); } catch (e) { }
      driveGc();
    });
  }
  function driveGc() {
    if (!GD.tok) return;
    var q = []; try { q = JSON.parse(localStorage.getItem(gcKey()) || "[]"); } catch (e) { }
    q.slice(0, 50).forEach(function (g) {
      gfetch(GAPI + "/drive/v3/files/" + encodeURIComponent(g), { method: "DELETE" }).then(ok, function (e) { if (/không còn/.test(e.message)) ok(); });
      function ok() { var a = []; try { a = JSON.parse(localStorage.getItem(gcKey()) || "[]"); } catch (e) { } try { localStorage.setItem(gcKey(), JSON.stringify(a.filter(function (x) { return x !== g; }))); } catch (e) { } }
    });
  }
  function driveSwitch() {
    if (st.set.gd) {
      if (!confirm("Tắt lưu vào Google Drive? Ảnh, tệp mới sẽ lưu trên máy chủ (tối đa 10 MB mỗi tệp, tính vào 50 MB của bạn). Tệp đã ở Drive vẫn để nguyên ở đó.")) return;
      st.set.gd = 0; return saveSet().then(paint, err);
    }
    driveToken(true).then(driveFolder).then(function (f) { st.set.gd = 1; st.set.gf = f; return saveSet(); })
      .then(function () { paint(); toast("Đã bật lưu vào Google Drive", "Ảnh, tệp, ghi âm mới được khóa trên máy này rồi mới gửi vào Drive của bạn, thư mục \"Tác nghiệp - tệp đã khóa\"."); }, err);
  }
  function driveBanner(noteId) { // ghi chú có tệp trên Drive mà chưa mở quyền: một thanh để bấm mở
    if (!E || E.id !== noteId || !root || root.querySelector(".nt-gd")) return;
    var w = el("div", "nt-warn nt-gd", "Ảnh, tệp của ghi chú này nằm trên Google Drive của bạn.");
    w.appendChild(btn(null, "Mở từ Drive", function () { driveToken(true).then(function () { w.remove(); if (E && E.id === noteId) hydrate(E.body, noteId); }, err); }));
    var ed = root.querySelector(".nt-ed"); if (ed) ed.insertBefore(w, ed.children[1] || null);
  }
  function readBytes(file) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = function () { no(new Error("Không đọc được tệp")); }; r.readAsArrayBuffer(file); }); }
  function shrinkImage(file, doc) { // thu nhỏ ảnh trên máy trước khi khóa và gửi; chế độ tài liệu: trắng đen, tăng tương phản
    return new Promise(function (ok, no) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = D.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        if (doc) { var d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (var i = 0; i < p.length; i += 4) { var g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; g = Math.max(0, Math.min(255, (g - 128) * 1.6 + 150)); p[i] = p[i + 1] = p[i + 2] = g; } x.putImageData(d, 0, 0); }
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { if (!b) return no(new Error("Không xử lý được ảnh")); readBytes(b).then(ok, no); }, "image/jpeg", doc ? 0.8 : 0.84);
      };
      img.onerror = function () { URL.revokeObjectURL(u); no(new Error("Không mở được ảnh này")); };
      img.src = u;
    });
  }

  /* ---------- mẫu sẵn ---------- */
  function tdy() { var d = new Date(); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); }
  var TPL = [
    ["Biên bản cuộc họp", function () { return "<h2>Biên bản cuộc họp</h2><p><b>Thời gian:</b> " + tdy() + "</p><p><b>Địa điểm:</b> </p><p><b>Chủ trì:</b> </p><p><b>Thành phần:</b> </p><h3>Nội dung</h3><ul><li></li></ul><h3>Kết luận</h3><ul><li></li></ul><h3>Phân công thực hiện</h3><ul class=\"ck\"><li data-c=\"0\">Việc, người làm, hạn</li></ul>"; }],
    ["Nhật ký công tác ngày", function () { return "<h2>Nhật ký ngày " + tdy() + "</h2><h3>Việc chính hôm nay</h3><ul class=\"ck\"><li data-c=\"0\"></li></ul><h3>Đã làm</h3><ul><li></li></ul><h3>Vướng mắc, cần xin ý kiến</h3><ul><li></li></ul><h3>Chuyển sang ngày mai</h3><ul class=\"ck\"><li data-c=\"0\"></li></ul>"; }],
    ["Kế hoạch tuần", function () { var h = "<h2>Kế hoạch tuần</h2>"; ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu"].forEach(function (d) { h += "<h3>" + d + "</h3><ul class=\"ck\"><li data-c=\"0\"></li></ul>"; }); return h + "<h3>Ghi nhớ</h3><p></p>"; }],
    ["Ghi chép làm việc với đơn vị", function () { return "<h2>Làm việc với đơn vị</h2><p><b>Đơn vị:</b> </p><p><b>Ngày:</b> " + tdy() + "</p><p><b>Người tiếp, người dự:</b> </p><h3>Đơn vị báo cáo</h3><ul><li></li></ul><h3>Ý kiến của đoàn</h3><ul><li></li></ul><h3>Việc đơn vị cần làm tiếp</h3><ul class=\"ck\"><li data-c=\"0\"></li></ul>"; }],
    ["Đề cương báo cáo", function () { return "<h2>Đề cương báo cáo</h2><h3>I. Tình hình, kết quả thực hiện</h3><p></p><h3>II. Hạn chế, nguyên nhân</h3><p></p><h3>III. Nhiệm vụ, giải pháp thời gian tới</h3><p></p><h3>IV. Kiến nghị, đề xuất</h3><p></p>"; }],
    ["Danh sách việc cần làm", function () { return "<h2>Việc cần làm</h2><ul class=\"ck\"><li data-c=\"0\"></li></ul>"; }],
    ["Ghi nhanh ý tưởng", function () { return "<p></p>"; }]
  ];

  /* ---------- tìm kiếm ---------- */
  function parseQ(q) { // từ khóa, "cụm từ", -loại trừ, the:x, so:x, co:viec, co:tep, co:anh, co:nhac
    var out = { words: [], not: [], tag: [], nb: [], has: [] }, re = /(-?)(?:(\w+):)?(?:"([^"]+)"|(\S+))/g, m;
    while ((m = re.exec(q))) {
      var key = fold(m[2] || ""), val = fold(m[3] || m[4] || "");
      if (!val) continue;
      if (key === "the" || key === "tag") out.tag.push(val);
      else if (key === "so") out.nb.push(val);
      else if (key === "co") out.has.push(val);
      else (m[1] ? out.not : out.words).push(m[2] ? fold(m[2]) + ":" + val : val);
    }
    return out;
  }
  function match(n, P) {
    var m = n.m, b = st.bodies[n.id], txt = fold(m.t + " " + (m.tg || []).join(" ") + " " + (b ? findText(b.h) : m.sn || ""));
    if (P.words.some(function (w) { return txt.indexOf(w) < 0; })) return false;
    if (P.not.some(function (w) { return txt.indexOf(w) >= 0; })) return false;
    if (P.tag.some(function (t) { return !(m.tg || []).some(function (x) { return fold(x).indexOf(t) >= 0; }); })) return false;
    if (P.nb.some(function (t) { var nb = nbById(m.nb); return !nb || fold(nb.t).indexOf(t) < 0; })) return false;
    return P.has.every(function (h) {
      if (h === "viec") return m.ck && m.ck[0] < m.ck[1];
      if (h === "tep") return m.fa > 0;
      if (h === "anh") return m.fi > 0;
      if (h === "nhac") return !!m.rm;
      return true;
    });
  }
  function nbById(id) { return st.set.nb.filter(function (x) { return x.id === id; })[0]; }

  /* ---------- giao diện ---------- */
  var root = null;
  function css() {
    if (D.getElementById("tn-notes-css")) return;
    var s = el("style"); s.id = "tn-notes-css";
    s.textContent = [
      ".nt{display:grid;grid-template-columns:220px 320px 1fr;gap:0;background:var(--card);border:1px solid var(--line);border-radius:10px;min-height:calc(100vh - 190px);overflow:hidden}",
      ".nt-side{border-right:1px solid var(--line);padding:12px 10px;overflow:auto;background:var(--bg)}",
      ".nt-side .new{width:100%;margin-bottom:8px}.nt-side h4{margin:14px 6px 4px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);display:flex;align-items:center}",
      ".nt-side h4 button{margin-left:auto;border:0;background:none;color:var(--red);font-weight:700;font-size:15px;padding:0 4px}",
      ".nt-side .it{display:flex;align-items:center;gap:6px;width:100%;text-align:left;border:0;background:none;border-radius:6px;padding:6px 8px;color:var(--ink)}",
      ".nt-side .it:hover{background:var(--card)}.nt-side .it.on{background:var(--gold-bg);font-weight:650}.nt-side .it span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nt-side .it small{color:var(--mute)}",
      ".nt-q{margin-top:14px;font-size:12px;color:var(--mute);padding:0 6px}.nt-q i{display:block;height:6px;border-radius:9px;background:var(--line);margin-top:4px;overflow:hidden}.nt-q i b{display:block;height:100%;background:var(--gold)}",
      ".nt-list{border-right:1px solid var(--line);display:flex;flex-direction:column;min-width:0}",
      ".nt-lh{padding:10px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:6px}.nt-lh h3{margin:0;font-size:16px;display:flex;align-items:center;gap:6px}.nt-lh h3 small{font-weight:400;color:var(--mute);font-size:12px}",
      ".nt-lh .row{display:flex;gap:6px}.nt-lh input[type=search]{flex:1 1 120px;min-width:90px;padding:7px 10px;border:1px solid var(--line);border-radius:7px;background:var(--bg)}.nt-lh select{flex:0 1 auto;width:auto;min-width:0;border:1px solid var(--line);border-radius:7px;background:var(--bg);padding:4px}",
      ".nt-items{overflow:auto;flex:1}.nt-card{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:none;padding:10px 12px;color:var(--ink)}",
      ".nt-card:hover{background:var(--bg)}.nt-card.on{background:var(--gold-bg)}.nt-card b{display:block;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".nt-card p{margin:3px 0;color:var(--mute);font-size:12.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.nt-card .mt{font-size:11.5px;color:var(--mute);display:flex;gap:8px;flex-wrap:wrap}",
      ".nt-card .tg{background:var(--bg);border:1px solid var(--line);border-radius:99px;padding:0 7px}.nt-card .pin{color:var(--gold)}",
      ".nt-empty{padding:28px 16px;color:var(--mute);text-align:center}",
      ".nt-ed{display:flex;flex-direction:column;min-width:0}.nt-eh{display:flex;gap:6px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line);flex-wrap:wrap}",
      ".nt-eh select,.nt-eh input{border:1px solid var(--line);border-radius:6px;background:var(--bg);padding:4px 6px;font-size:12.5px;max-width:170px}",
      ".nt-eh .sv{font-size:12px;color:var(--mute);margin-left:auto}.nt-eh .ib{border:1px solid var(--line);background:none;border-radius:6px;padding:4px 9px;font-size:12.5px}.nt-eh .ib.on{background:var(--gold-bg);border-color:var(--gold)}",
      ".nt-title{border:0;background:none;font-size:22px;font-weight:700;padding:14px 18px 4px;outline:none;width:100%}",
      ".nt-tags{display:flex;gap:5px;flex-wrap:wrap;padding:0 18px 6px;align-items:center}.nt-tags span{background:var(--bg);border:1px solid var(--line);border-radius:99px;padding:1px 4px 1px 9px;font-size:12px}",
      ".nt-tags span button{border:0;background:none;color:var(--mute);padding:0 4px}.nt-tags input{border:0;background:none;outline:none;font-size:12.5px;min-width:120px}",
      ".nt-tb{display:flex;gap:2px;flex-wrap:wrap;padding:4px 12px;border-bottom:1px solid var(--line);border-top:1px solid var(--line);position:sticky;top:0;background:var(--card);z-index:2}",
      ".nt-tb button{border:0;background:none;border-radius:5px;padding:4px 8px;font-size:13px;color:var(--ink);min-width:30px}.nt-tb button:hover{background:var(--bg)}.nt-tb .sep{width:1px;background:var(--line);margin:3px 4px}",
      ".nt-scroll{overflow:auto;flex:1}.nt-body{padding:12px 18px 80px;outline:none;min-height:300px;font-size:15px;line-height:1.6;max-width:860px}",
      ".nt-body:empty::before{content:attr(data-ph);color:var(--mute)}.nt-body h1{font-size:24px}.nt-body h2{font-size:20px}.nt-body h3{font-size:17px}",
      ".nt-body blockquote{border-left:3px solid var(--gold);margin:8px 0;padding:2px 12px;color:var(--mute)}.nt-body pre{background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:8px 10px;white-space:pre-wrap}",
      ".nt-body table{border-collapse:collapse;margin:8px 0}.nt-body td,.nt-body th{border:1px solid var(--line);padding:5px 8px;min-width:60px;vertical-align:top}.nt-body th{background:var(--bg)}",
      ".nt-body img{max-width:100%;border-radius:6px;display:block;margin:6px 0;min-height:40px;background:var(--bg)}.nt-body mark{background:#f7e39a;color:#23201c}",
      ".nt-body a{color:var(--red)}.nt-body a.nl{background:var(--gold-bg);border-radius:4px;padding:0 4px;text-decoration:none;cursor:pointer}",
      ".nt-body a.att,.nt-body div.aud{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin:4px 0;background:var(--bg);color:var(--ink);text-decoration:none;cursor:pointer;user-select:none}",
      ".nt-body a.att::before{content:'';width:12px;height:15px;border:2px solid var(--gold);border-radius:2px}.nt-body div.aud{display:flex;max-width:420px}.nt-body div.aud audio{flex:1;height:34px}",
      ".nt-body ul.ck{list-style:none;padding-left:4px}.nt-body ul.ck li{position:relative;padding-left:28px;margin:3px 0}",
      ".nt-body ul.ck li::before{content:'';position:absolute;left:2px;top:4px;width:15px;height:15px;border:2px solid var(--mute);border-radius:4px;cursor:pointer}",
      ".nt-body ul.ck li[data-c='1']{color:var(--mute);text-decoration:line-through}.nt-body ul.ck li[data-c='1']::before{background:var(--ok);border-color:var(--ok)}",
      ".nt-body ul.ck li[data-c='1']::after{content:'';position:absolute;left:8px;top:6px;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}",
      ".nt-foot{font-size:12px;color:var(--mute);padding:8px 18px;border-top:1px solid var(--line);display:flex;gap:12px;flex-wrap:wrap}",
      ".nt-foot button{border:0;background:none;color:var(--red);padding:0;font-size:12px}",
      ".nt-warn{background:var(--gold-bg);padding:8px 14px;font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.nt-warn button{border:1px solid var(--line);background:var(--card);border-radius:6px;padding:3px 9px}",
      ".nt-back{display:none}.nt-pick{position:absolute;z-index:20;background:var(--card);border:1px solid var(--line);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);max-height:240px;overflow:auto;min-width:240px}",
      ".nt-pick button{display:block;width:100%;text-align:left;border:0;background:none;padding:7px 12px}.nt-pick button:hover,.nt-pick button.on{background:var(--gold-bg)}",
      ".nt-hist{display:grid;grid-template-columns:200px 1fr;gap:12px}.nt-hist .lst button{display:block;width:100%;text-align:left;border:1px solid var(--line);background:none;border-radius:6px;padding:6px 8px;margin-bottom:6px}",
      ".nt-hist .lst button.on{background:var(--gold-bg)}.nt-hist .pv{border:1px solid var(--line);border-radius:8px;padding:10px 14px;max-height:55vh;overflow:auto}",
      ".nt-rec{display:flex;align-items:center;gap:10px;font-variant-numeric:tabular-nums}.nt-rec i{width:12px;height:12px;border-radius:50%;background:var(--bad);animation:ntp 1s infinite}@keyframes ntp{50%{opacity:.3}}",
      "@media(max-width:1100px){.nt{grid-template-columns:190px 1fr}.nt .nt-ed{display:none}.nt.ed .nt-list{display:none}.nt.ed .nt-ed{display:flex}.nt-back{display:inline-block}}",
      "@media(max-width:760px){.nt{grid-template-columns:1fr;min-height:calc(100vh - 140px);border-radius:0;border-left:0;border-right:0}.nt .nt-side{display:none}.nt.sd .nt-side{display:block}.nt.sd .nt-list{display:none}.nt-side .x{display:inline-block}.nt-title{font-size:19px;padding:10px 12px 2px}.nt-body{padding:10px 12px 80px}.nt-tags{padding:0 12px 6px}.nt-hist{grid-template-columns:1fr}}",
      ".nt-side .x,.nt-lh .mb{display:none}@media(max-width:760px){.nt-lh .mb{display:inline-block}.nt-lh .nwm{margin-left:auto;padding:6px 12px;font-size:14px}}",
      ".nt-tb .more{display:none}@media(max-width:760px){.nt-tb:not(.all) .x2{display:none}.nt-tb .more{display:inline-block;font-weight:600;color:var(--red)}}",
      "@media print{body.nt-print>*{display:none!important}body.nt-print .nt-printbox{display:block!important}.nt-printbox{font:15px/1.6 serif;color:#000}.nt-printbox ul.ck li[data-c='1']{text-decoration:line-through}}",
      ".nt-printbox{display:none}"
    ].join("\n");
    D.head.appendChild(s);
  }
  function btn(cls, txt, fn, title) { var b = el("button", cls, txt); b.type = "button"; if (title) { b.title = title; b.setAttribute("aria-label", title); } b.onclick = fn; return b; }
  function modal(title, build, foot) {
    var ov = el("div", "ov"), md = el("div", "modal"); md.setAttribute("role", "dialog"); md.setAttribute("aria-label", title); ov.appendChild(md);
    md.appendChild(el("h3", null, title)); var mb = el("div", "mb"); mb.style.display = "block"; md.appendChild(mb);
    var mf = el("div", "mf"); md.appendChild(mf);
    function close() { ov.remove(); D.removeEventListener("keydown", esc); }
    function esc(e) { if (e.key === "Escape") close(); }
    D.addEventListener("keydown", esc); ov.addEventListener("mousedown", function (e) { if (e.target === ov) close(); });
    build(mb, close); (foot || function () { })(mf, close);
    if (!mf.childNodes.length) mf.appendChild(btn("btn alt", "Đóng", close));
    D.body.appendChild(ov); return close;
  }

  function visible() {
    var f = ui.filter, P = parseQ(ui.q), out = [];
    Object.keys(st.notes).forEach(function (id) {
      var n = st.notes[id], m = n.m;
      if (f.k === "trash") { if (!m.tr) return; } else if (m.tr) return;
      if (f.k === "pin" && !m.pin) return;
      if (f.k === "todo" && !(m.ck && m.ck[0] < m.ck[1])) return;
      if (f.k === "rem" && !m.rm) return;
      if (f.k === "nb" && m.nb !== f.id) return;
      if (f.k === "tag" && (m.tg || []).indexOf(f.id) < 0) return;
      if (ui.q && !match(n, P)) return;
      out.push(n);
    });
    var key = f.k === "rem" ? "rm" : ui.sort;
    out.sort(function (a, b) {
      if (f.k !== "trash" && !!b.m.pin !== !!a.m.pin && key !== "rm") return b.m.pin ? 1 : -1;
      if (key === "t") return fold(a.m.t).localeCompare(fold(b.m.t));
      if (key === "c") return String(b.m.c || "").localeCompare(String(a.m.c || ""));
      if (key === "rm") return String(a.m.rm || "").localeCompare(String(b.m.rm || ""));
      return String(b.u || "").localeCompare(String(a.u || ""));
    });
    return out;
  }
  function allTags() { var c = {}; Object.keys(st.notes).forEach(function (id) { var m = st.notes[id].m; if (m.tr) return; (m.tg || []).forEach(function (t) { c[t] = (c[t] || 0) + 1; }); }); return Object.keys(c).sort(function (a, b) { return fold(a).localeCompare(fold(b)); }).map(function (t) { return [t, c[t]]; }); }

  function paint() {
    if (!root || !root.isConnected) return;
    paintSide(); paintList();
  }
  function setFilter(f) { ui.filter = f; ui.pane = "list"; root.classList.remove("sd", "ed"); paintSide(); paintList(); }
  function paintSide() {
    var s = root.querySelector(".nt-side"); s.textContent = "";
    var top = el("div"); top.style.display = "flex"; top.style.gap = "6px";
    if (canWrite()) { var nb = btn("btn new", "Ghi chú mới", function () { newNote(); }); top.appendChild(nb); }
    top.appendChild(btn("ib x", "Đóng", function () { root.classList.remove("sd"); })); s.appendChild(top);
    if (canWrite()) {
      var row = el("div"); row.style.display = "flex"; row.style.gap = "6px"; row.style.marginBottom = "6px";
      var b1 = btn("btn alt", "Hôm nay", daily, "Mở ghi chú của ngày hôm nay"); b1.style.flex = "1";
      var b2 = btn("btn alt", "Từ mẫu", pickTemplate, "Tạo ghi chú từ mẫu"); b2.style.flex = "1";
      row.appendChild(b1); row.appendChild(b2); s.appendChild(row);
    }
    function item(label, f, count) {
      var on = ui.filter.k === f.k && ui.filter.id === f.id;
      var b = btn("it" + (on ? " on" : ""), null, function () { setFilter(f); });
      b.appendChild(el("span", null, label)); if (count != null) b.appendChild(el("small", null, String(count))); s.appendChild(b); return b;
    }
    var live = Object.keys(st.notes).map(function (k) { return st.notes[k].m; }).filter(function (m) { return !m.tr; });
    item("Tất cả ghi chú", { k: "all" }, live.length);
    item("Đã ghim", { k: "pin" }, live.filter(function (m) { return m.pin; }).length);
    item("Còn việc chưa xong", { k: "todo" }, live.filter(function (m) { return m.ck && m.ck[0] < m.ck[1]; }).length);
    item("Có nhắc hẹn", { k: "rem" }, live.filter(function (m) { return m.rm; }).length);
    var h = el("h4", null, "Sổ ghi chú"); if (canWrite()) h.appendChild(btn(null, "+", addNotebook, "Thêm sổ ghi chú")); s.appendChild(h);
    st.set.nb.slice().sort(function (a, b) { return fold(a.t).localeCompare(fold(b.t)); }).forEach(function (nb) {
      var b = item(nb.t, { k: "nb", id: nb.id }, live.filter(function (m) { return m.nb === nb.id; }).length);
      if (canWrite()) b.oncontextmenu = function (e) { e.preventDefault(); editNotebook(nb); };
      if (canWrite()) b.ondblclick = function () { editNotebook(nb); };
    });
    if (!st.set.nb.length) s.appendChild(el("div", "nt-q", "Chưa có sổ. Bấm + để tạo sổ, ví dụ Việc cơ quan, Học tập, Gia đình."));
    var tags = allTags();
    if (tags.length) { s.appendChild(el("h4", null, "Thẻ")); tags.forEach(function (t) { item("#" + t[0], { k: "tag", id: t[0] }, t[1]); }); }
    if (st.set.ss.length) {
      s.appendChild(el("h4", null, "Tìm đã lưu"));
      st.set.ss.forEach(function (x) { var b = btn("it", null, function () { ui.q = x.q; setFilter({ k: "all" }); ensureSearch(); }); b.appendChild(el("span", null, x.t)); if (canWrite()) b.oncontextmenu = function (e) { e.preventDefault(); if (confirm("Bỏ tìm đã lưu \"" + x.t + "\"?")) { st.set.ss = st.set.ss.filter(function (y) { return y !== x; }); saveSet().then(paint, err); } }; s.appendChild(b); });
    }
    s.appendChild(el("h4", null, "Khác"));
    item("Thùng rác", { k: "trash" }, Object.keys(st.notes).filter(function (k) { return st.notes[k].m.tr; }).length);
    var more = el("div"); more.style.display = "flex"; more.style.flexDirection = "column"; more.style.gap = "2px";
    if (canWrite()) more.appendChild(btn("it", "Nhập ghi chú từ tệp", importUI, "Nhập từ tệp .enex, .md, .txt, .html"));
    if (canWrite()) more.appendChild(btn("it", "Lưu trang web bằng một nút", clipHelp, "Cài nút lưu trang web vào trình duyệt hoặc điện thoại"));
    more.appendChild(btn("it", "Xuất tất cả ra tệp", exportAll));
    more.appendChild(btn("it", "Cách dùng nhanh", helpUI));
    if (driveAvail()) { prepDrive(); more.appendChild(btn("it", st.set.gd ? "Đang lưu tệp vào Google Drive (bấm để tắt)" : "Lưu ảnh, tệp vào Google Drive của tôi", driveSwitch, "Tệp được khóa trên máy này rồi mới gửi vào Drive, Google không đọc được nội dung")); }
    s.appendChild(more);
    var q = el("div", "nt-q"); var pct = st.quota ? Math.min(100, st.used / st.quota * 100) : 0;
    q.appendChild(D.createTextNode("Đã dùng " + size(st.used) + " / " + size(st.quota || 0)));
    var bar = el("i"), bb = el("b"); bb.style.width = pct.toFixed(1) + "%"; bar.appendChild(bb); q.appendChild(bar);
    q.appendChild(el("div", null, st.enc ? (driveOn() ? "Ảnh, tệp mới nằm trên Google Drive của bạn, không tính vào đây." : "") : (window.TN_KIND === "personal" ? "" : "Mọi thành viên của không gian này cùng xem các ghi chú ở đây.")));
    s.appendChild(q);
  }
  function listTitle() {
    var f = ui.filter;
    if (f.k === "pin") return "Đã ghim"; if (f.k === "todo") return "Còn việc chưa xong"; if (f.k === "rem") return "Có nhắc hẹn"; if (f.k === "trash") return "Thùng rác";
    if (f.k === "nb") { var nb = nbById(f.id); return nb ? nb.t : "Sổ ghi chú"; }
    if (f.k === "tag") return "#" + f.id;
    return "Tất cả ghi chú";
  }
  function paintList() {
    var L = root.querySelector(".nt-items"), items = visible();
    var h = root.querySelector(".nt-lh h3"); h.textContent = "";
    h.appendChild(btn("ib mb", "Mục", function () { root.classList.add("sd"); }, "Mở danh mục"));
    h.appendChild(D.createTextNode(listTitle())); h.appendChild(el("small", null, items.length + " ghi chú"));
    if (canWrite()) h.appendChild(btn("btn mb nwm", "+ Mới", function () { newNote(); }, "Ghi chú mới"));
    L.textContent = "";
    if (ui.filter.k === "trash" && items.length) {
      var w = el("div", "nt-warn", "Ghi chú trong thùng rác tự xóa hẳn sau 30 ngày.");
      if (canWrite()) w.appendChild(btn(null, "Dọn sạch thùng rác", function () { if (!confirm("Xóa hẳn " + items.length + " ghi chú trong thùng rác? Không lấy lại được.")) return; Promise.all(items.map(function (n) { return api("/notes/del", { id: n.id }).then(function (j) { delete st.notes[n.id]; st.used = j.used; driveGone(j.drive, n.id); }); })).then(paint, err); }));
      L.appendChild(w);
    }
    if (!items.length) {
      L.appendChild(el("div", "nt-empty", ui.q ? (st.allBodies ? "Không có ghi chú nào khớp." : "Đang tìm trong nội dung…") : ui.filter.k === "trash" ? "Thùng rác trống." : "Chưa có ghi chú nào ở đây."));
      return;
    }
    items.slice(0, 600).forEach(function (n) {
      var m = n.m, b = btn("nt-card" + (ui.cur === n.id ? " on" : ""), null, function () { openNote(n.id); });
      var t = el("b", null, (m.pin ? "" : "") + (m.t || "Chưa đặt tiêu đề")); if (m.pin) { var p = el("span", "pin", "★ "); t.insertBefore(p, t.firstChild); }
      b.appendChild(t);
      var sn = m.sn || "";
      if (ui.q && st.bodies[n.id]) { var full = findText(st.bodies[n.id].h), P = parseQ(ui.q), w = P.words[0]; if (w) { var i = fold(full).indexOf(w); if (i >= 0) sn = (i > 40 ? "…" : "") + full.slice(Math.max(0, i - 40), i + 120); } }
      b.appendChild(el("p", null, sn || " "));
      var mt = el("div", "mt"); mt.appendChild(el("span", null, vnDate(n.u)));
      var nb = nbById(m.nb); if (nb && ui.filter.k !== "nb") mt.appendChild(el("span", null, nb.t));
      if (m.ck && m.ck[1]) mt.appendChild(el("span", null, m.ck[0] + "/" + m.ck[1] + " việc"));
      if (m.rm) mt.appendChild(el("span", null, "Nhắc " + vnDate(m.rm) + (m.rmd ? " (đã nhắc)" : "")));
      if (m.fa) mt.appendChild(el("span", null, m.fa + " tệp"));
      (m.tg || []).slice(0, 3).forEach(function (x) { mt.appendChild(el("span", "tg", x)); });
      b.appendChild(mt); L.appendChild(b);
    });
    if (items.length > 600) L.appendChild(el("div", "nt-empty", "Còn " + (items.length - 600) + " ghi chú nữa. Gõ thêm từ khóa để thu hẹp."));
  }
  function ensureSearch() {
    var inp = root.querySelector(".nt-lh input[type=search]"); if (inp) inp.value = ui.q;
    if (ui.q && !st.allBodies) { paintList(); loadAll().then(paintList, function () { toast("Chưa tải hết nội dung để tìm", "Thử lại sau ít phút."); }); }
    else paintList();
  }

  /* ---------- trình soạn ---------- */
  var E = null; // phần soạn đang mở
  function emptyEditor() {
    var ed = root.querySelector(".nt-ed"); ed.textContent = "";
    var box = el("div", "nt-empty"); box.style.margin = "auto";
    box.appendChild(el("p", null, "Chọn một ghi chú để xem, hoặc tạo ghi chú mới."));
    if (canWrite()) box.appendChild(btn("btn", "Ghi chú mới", function () { newNote(); }));
    ed.appendChild(box); E = null; ui.cur = null;
  }
  function newNote(html, title, extra) {
    if (!canWrite()) return Promise.resolve();
    var id = rid(), now = new Date().toISOString();
    var m = Object.assign({ t: title || "", nb: ui.filter.k === "nb" ? ui.filter.id : (st.set.def || ""), tg: ui.filter.k === "tag" ? [ui.filter.id] : [], c: now, sn: "" }, extra || {});
    var h = clean(html || "<p></p>"); var sx = stats(h); m.ck = sx.ck; m.sn = textOf(h).slice(0, 180);
    return flush().then(function () { return putNote(id, m, h); }).then(function () { ui.cur = id; paintList(); openNote(id, true); return id; }, err);
  }
  function daily() {
    var d = ymd(new Date()), found = Object.keys(st.notes).filter(function (k) { var m = st.notes[k].m; return m.dy === d && !m.tr; })[0];
    if (found) return openNote(found);
    newNote(TPL[1][1](), "Nhật ký ngày " + tdy(), { dy: d });
  }
  function pickTemplate() {
    modal("Tạo ghi chú từ mẫu", function (mb, close) {
      var list = TPL.map(function (t) { return [t[0], t[1]]; }).concat(st.set.tp.map(function (t) { return [t.t + " (mẫu của tôi)", function () { return t.h; }, t]; }));
      list.forEach(function (t) {
        var r = el("div"); r.style.display = "flex"; r.style.gap = "6px"; r.style.marginBottom = "6px";
        var b = btn("btn alt", t[0], function () { close(); newNote(t[1](), t[2] ? "" : t[0] === "Ghi nhanh ý tưởng" ? "" : t[0]); }); b.style.flex = "1"; b.style.textAlign = "left"; r.appendChild(b);
        if (t[2] && canWrite()) r.appendChild(btn("ib", "Bỏ", function () { st.set.tp = st.set.tp.filter(function (x) { return x !== t[2]; }); saveSet().then(function () { close(); pickTemplate(); }, err); }, "Bỏ mẫu này"));
        mb.appendChild(r);
      });
      mb.appendChild(el("p", "meta", "Muốn có mẫu riêng: mở một ghi chú, bấm Thêm rồi chọn Lưu làm mẫu."));
    });
  }
  function openNote(id, focusTitle) {
    return flush().then(function () {
      var n = st.notes[id]; if (!n) { emptyEditor(); return; }
      ui.cur = id; root.classList.add("ed"); root.classList.remove("sd"); paintList();
      var ed = root.querySelector(".nt-ed"); ed.textContent = ""; ed.appendChild(el("div", "nt-empty", "Đang mở…"));
      return getBodies([id]).then(function () { if (ui.cur === id) buildEditor(n, focusTitle); }, function (e) { ed.textContent = ""; ed.appendChild(el("div", "nt-empty", "Chưa mở được ghi chú: " + (e.message || ""))); });
    });
  }
  function buildEditor(n, focusTitle) {
    var ed = root.querySelector(".nt-ed"); ed.textContent = "";
    var ro = !canWrite() || !!n.m.tr || (st.bodies[n.id] && st.bodies[n.id].err);
    E = { id: n.id, ro: ro };
    ui.base = n.v; ui.dirty = false;
    var head = el("div", "nt-eh");
    head.appendChild(btn("ib nt-back", "Danh sách", function () { flush(); root.classList.remove("ed"); }, "Về danh sách"));
    if (n.m.tr) {
      var w = el("div", "nt-warn", "Ghi chú này đang ở thùng rác.");
      if (canWrite()) {
        w.appendChild(btn(null, "Khôi phục", function () { metaPatch(n.id, { tr: 0 }).then(function () { openNote(n.id); }); }));
        w.appendChild(btn(null, "Xóa hẳn", function () { if (!confirm("Xóa hẳn ghi chú này cùng ảnh, tệp và lịch sử? Không lấy lại được.")) return; api("/notes/del", { id: n.id }).then(function (j) { delete st.notes[n.id]; st.used = j.used; driveGone(j.drive, n.id); emptyEditor(); paint(); }, err); }));
      }
      ed.appendChild(w);
    }
    var nbSel = el("select"); nbSel.title = "Sổ ghi chú"; nbSel.setAttribute("aria-label", "Sổ ghi chú");
    var o0 = el("option", null, "Không thuộc sổ nào"); o0.value = ""; nbSel.appendChild(o0);
    st.set.nb.forEach(function (x) { var o = el("option", null, x.t); o.value = x.id; nbSel.appendChild(o); }); nbSel.value = n.m.nb || "";
    nbSel.disabled = ro; nbSel.onchange = function () { metaPatch(n.id, { nb: nbSel.value }); };
    head.appendChild(nbSel);
    var pin = btn("ib" + (n.m.pin ? " on" : ""), n.m.pin ? "Đã ghim" : "Ghim", function () { metaPatch(n.id, { pin: !st.notes[n.id].m.pin }).then(function () { var on = st.notes[n.id].m.pin; pin.textContent = on ? "Đã ghim" : "Ghim"; pin.classList.toggle("on", on); }); }, "Ghim lên đầu danh sách");
    pin.disabled = ro; head.appendChild(pin);
    var rm = el("input"); rm.type = "datetime-local"; rm.title = "Nhắc hẹn"; rm.setAttribute("aria-label", "Nhắc hẹn"); rm.value = n.m.rm ? toLocalInput(n.m.rm) : ""; rm.disabled = ro;
    rm.onchange = function () { metaPatch(n.id, { rm: rm.value ? new Date(rm.value).toISOString() : "", rmd: 0 }); };
    head.appendChild(el("span", "meta", "Nhắc")); head.appendChild(rm);
    var sv = el("span", "sv", ro ? "Chỉ xem" : "Đã lưu"); head.appendChild(sv); E.sv = sv;
    head.appendChild(btn("ib", "Thêm", function () { moreMenu(n.id); }, "Thêm thao tác"));
    ed.appendChild(head);
    var sc = el("div", "nt-scroll"); ed.appendChild(sc);
    var title = el("input", "nt-title"); title.value = n.m.t || ""; title.placeholder = "Tiêu đề"; title.setAttribute("aria-label", "Tiêu đề ghi chú"); title.readOnly = ro; title.maxLength = 300;
    title.oninput = dirty; title.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); body.focus(); } };
    sc.appendChild(title); E.title = title;
    var tags = el("div", "nt-tags"); sc.appendChild(tags); E.tags = (n.m.tg || []).slice(); E.tagsEl = tags; paintTags();
    var tb = el("div", "nt-tb"); if (!ro) sc.appendChild(tb);
    var body = el("div", "nt-body"); body.setAttribute("data-ph", "Bắt đầu ghi. Gõ # và dấu cách để làm đề mục, [] để làm danh sách việc, [[ để liên kết ghi chú khác.");
    body.contentEditable = ro ? "false" : "true"; body.spellcheck = true; body.setAttribute("role", "textbox"); body.setAttribute("aria-multiline", "true"); body.setAttribute("aria-label", "Nội dung ghi chú");
    body.innerHTML = clean(st.bodies[n.id].h || ""); sc.appendChild(body); E.body = body;
    var foot = el("div", "nt-foot"); sc.appendChild(foot); E.foot = foot; paintFoot();
    if (!ro) toolbar(tb, body);
    hydrate(body, n.id);
    body.addEventListener("input", dirty);
    body.addEventListener("keydown", keys);
    body.addEventListener("click", clicks);
    body.addEventListener("paste", paste);
    body.addEventListener("drop", drop);
    if (focusTitle && !ro) title.focus();
  }
  function toLocalInput(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function paintTags() {
    var t = E.tagsEl; t.textContent = "";
    E.tags.forEach(function (x) { var s = el("span", null, "#" + x); if (!E.ro) s.appendChild(btn(null, "×", function () { E.tags = E.tags.filter(function (y) { return y !== x; }); paintTags(); dirty(); }, "Bỏ thẻ " + x)); t.appendChild(s); });
    if (E.ro) return;
    var inp = el("input"); inp.placeholder = E.tags.length ? "Thêm thẻ" : "Thêm thẻ, ví dụ: họp, gấp"; inp.setAttribute("aria-label", "Thêm thẻ"); inp.maxLength = 40;
    var dl = el("datalist"); dl.id = "nt-tl"; allTags().forEach(function (x) { var o = el("option"); o.value = x[0]; dl.appendChild(o); }); inp.setAttribute("list", "nt-tl");
    inp.onkeydown = function (e) { if ((e.key === "Enter" || e.key === ",") && inp.value.trim()) { e.preventDefault(); var v = inp.value.trim().replace(/^#/, "").slice(0, 40); if (E.tags.indexOf(v) < 0 && E.tags.length < 20) E.tags.push(v); paintTags(); dirty(); E.tagsEl.querySelector("input").focus(); } else if (e.key === "Backspace" && !inp.value && E.tags.length) { E.tags.pop(); paintTags(); dirty(); E.tagsEl.querySelector("input").focus(); } };
    t.appendChild(inp); t.appendChild(dl);
  }
  function paintFoot() {
    var n = st.notes[E.id]; if (!n) return; var f = E.foot; f.textContent = "";
    f.appendChild(el("span", null, "Tạo " + fullDate(n.m.c)));
    f.appendChild(el("span", null, "Sửa " + fullDate(n.u)));
    var w = textOf(E.body.innerHTML); f.appendChild(el("span", null, (w ? w.split(" ").length : 0) + " chữ"));
    f.appendChild(btn(null, "Ghi chú nhắc đến ghi chú này", function () { backlinks(E.id); }));
  }
  function hydrate(body, noteId) { // mở ảnh và bản ghi âm đã khóa ra để xem trên máy
    body.querySelectorAll("img[data-f]").forEach(function (img) {
      if (img.getAttribute("src")) return;
      fileUrl(noteId, img.getAttribute("data-f"), "image/jpeg").then(function (u) { img.src = u; }, function (e) { if (e && e.drive) driveBanner(noteId); else img.alt = "Không mở được ảnh"; });
    });
    body.querySelectorAll("div.aud[data-f]").forEach(function (d) {
      var a = d.querySelector("audio"); if (a && a.getAttribute("src")) return;
      if (!a) { d.textContent = ""; d.contentEditable = "false"; a = el("audio"); a.controls = true; a.preload = "none"; d.appendChild(a); d.appendChild(el("span", "meta", d.getAttribute("data-n") || "Bản ghi âm")); }
      fileUrl(noteId, d.getAttribute("data-f"), d.getAttribute("data-t") || "audio/webm").then(function (u) { a.src = u; }, function (e) { if (e && e.drive) driveBanner(noteId); else d.appendChild(el("span", "meta", " (không mở được)")); });
    });
    body.querySelectorAll("a.att").forEach(function (a) { a.contentEditable = "false"; if (!a.textContent.trim()) a.textContent = (a.getAttribute("data-n") || "Tệp") + (a.getAttribute("data-s") ? " (" + size(Number(a.getAttribute("data-s"))) + ")" : ""); });
  }
  function serial() { // nội dung để lưu: bỏ địa chỉ tạm của ảnh và trình phát
    var c = E.body.cloneNode(true);
    c.querySelectorAll("img").forEach(function (i) { i.removeAttribute("src"); });
    c.querySelectorAll("div.aud").forEach(function (d) { d.textContent = "Bản ghi âm"; });
    return clean(c.innerHTML);
  }
  function dirty() { if (!E || E.ro) return; ui.dirty = true; E.sv.textContent = "Chưa lưu"; clearTimeout(ui.timer); ui.timer = setTimeout(flush, 1200); }
  function flush() {
    clearTimeout(ui.timer);
    if (ui.saving) return ui.saving.then(flush);
    if (!E || E.ro || !ui.dirty) return Promise.resolve();
    var id = E.id, n = st.notes[id]; if (!n) return Promise.resolve();
    var h = serial(), sx = stats(h), t = E.title.value.trim().slice(0, 300);
    var m = Object.assign({}, n.m, { t: t, tg: E.tags.slice(), sn: textOf(h).slice(0, 180), ck: sx.ck, fi: sx.img, fa: sx.att });
    ui.dirty = false; E.sv.textContent = "Đang lưu…";
    var cur = E;
    ui.saving = putNote(id, m, h, ui.base).then(function (j) {
      ui.base = j.v; if (cur === E) { E.sv.textContent = "Đã lưu"; paintFoot(); } paintSide(); paintList();
    }, function (e) {
      if (e.status === 409 && e.j && e.j.conflict) conflict(id, h, m);
      else { ui.dirty = true; if (cur === E) E.sv.textContent = "Chưa lưu được"; err(e); }
    }).then(function () { ui.saving = null; });
    return ui.saving;
  }
  function conflict(id, h, m) {
    if (!E || E.id !== id) return;
    E.sv.textContent = "Có bản mới hơn";
    var w = el("div", "nt-warn", "Ghi chú này vừa được sửa ở nơi khác.");
    w.appendChild(btn(null, "Giữ bản của tôi", function () { api("/notes/index").then(function (j) { var x = j.notes.filter(function (y) { return y.id === id; })[0]; ui.base = x ? x.v : undefined; ui.dirty = true; w.remove(); return flush(); }, err); }));
    w.appendChild(btn(null, "Lấy bản kia", function () { st.rev = -1; delete st.bodies[id]; load(true).then(function () { openNote(id); }, err); }));
    root.querySelector(".nt-ed").insertBefore(w, root.querySelector(".nt-ed").children[1] || null);
  }

  function exec(cmd, v) { D.execCommand(cmd, false, v == null ? null : v); E.body.focus(); dirty(); }
  function block(tag) { exec("formatBlock", tag); }
  function insertHTML(h) { E.body.focus(); D.execCommand("insertHTML", false, clean(h)); hydrate(E.body, E.id); dirty(); }
  function toolbar(tb, body) {
    function b(txt, title, fn) { var x = btn(null, txt, function () { fn(); }, title); x.onmousedown = function (e) { e.preventDefault(); }; tb.appendChild(x); return x; }
    function sep() { tb.appendChild(el("span", "sep")); }
    b("B", "Chữ đậm (Ctrl+B)", function () { exec("bold"); }).style.fontWeight = "800";
    b("I", "Chữ nghiêng (Ctrl+I)", function () { exec("italic"); }).style.fontStyle = "italic";
    b("U", "Gạch chân (Ctrl+U)", function () { exec("underline"); }).style.textDecoration = "underline";
    b("S", "Gạch ngang", function () { exec("strikeThrough"); }).style.textDecoration = "line-through";
    b("Tô", "Tô sáng", function () { exec("hiliteColor", "#f7e39a"); });
    sep();
    b("H1", "Đề mục lớn", function () { block("H1"); }); b("H2", "Đề mục vừa", function () { block("H2"); }); b("H3", "Đề mục nhỏ", function () { block("H3"); }); b("¶", "Đoạn thường", function () { block("P"); });
    sep();
    b("• Ý", "Danh sách gạch đầu dòng", function () { exec("insertUnorderedList"); });
    b("1. Ý", "Danh sách đánh số", function () { exec("insertOrderedList"); });
    b("☐ Việc", "Danh sách việc cần làm", checklist);
    b("“ ”", "Trích dẫn", function () { block("BLOCKQUOTE"); });
    b("Mã", "Đoạn mã, giữ nguyên định dạng", function () { block("PRE"); });
    b("Bảng", "Chèn bảng", function () { insertHTML("<table><tbody><tr><th>Cột 1</th><th>Cột 2</th><th>Cột 3</th></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>"); });
    b("―", "Đường kẻ ngang", function () { exec("insertHorizontalRule"); });
    sep();
    b("Liên kết", "Chèn đường dẫn trang web", function () { var u = prompt("Địa chỉ trang web (bắt đầu bằng https://)", "https://"); u = safeHref(u); if (u) exec("createLink", u); });
    b("[[ ]]", "Liên kết tới ghi chú khác", function () { notePicker(function (id) { var t = st.notes[id].m.t || "Ghi chú"; insertHTML("<a class=\"nl\" data-n=\"" + id + "\">" + esc(t) + "</a>&nbsp;"); }); });
    b("Ngày giờ", "Chèn ngày giờ hiện tại", function () { var d = new Date(); exec("insertText", pad(d.getHours()) + ":" + pad(d.getMinutes()) + " " + tdy() + " "); });
    sep();
    b("Ảnh", "Chèn ảnh", function () { pickFile("image/*", false, function (f) { addImage(f, false); }); });
    b("Chụp tài liệu", "Chụp hoặc chọn ảnh giấy tờ, tự làm rõ chữ", function () { pickFile("image/*", true, function (f) { addImage(f, true); }); });
    b("Tệp", "Gắn tệp (tối đa " + maxLabel() + ")", function () { pickFile("", false, addFile); });
    b("Ghi âm", "Ghi âm giọng nói", recordUI);
    sep();
    b("Xóa định dạng", "Bỏ định dạng đoạn đang chọn", function () { exec("removeFormat"); });
    var KEEP = { "B": 1, "I": 1, "• Ý": 1, "☐ Việc": 1, "Ảnh": 1, "Chụp tài liệu": 1, "Ghi âm": 1 };
    Array.prototype.forEach.call(tb.children, function (x) { if (!KEEP[x.textContent]) x.classList.add("x2"); });
    var mo = btn("more", "Thêm…", function () { var on = tb.classList.toggle("all"); mo.textContent = on ? "Bớt" : "Thêm…"; }, "Hiện thêm công cụ định dạng");
    mo.onmousedown = function (e) { e.preventDefault(); }; tb.appendChild(mo);
  }
  function esc(s) { var d = el("div"); d.textContent = s; return d.innerHTML; }
  function checklist() {
    var s = window.getSelection(); if (!s.rangeCount) return;
    var li = closest(s.anchorNode, "LI");
    if (li && li.parentNode.tagName === "UL") { var ul = li.parentNode; if (ul.classList.contains("ck")) { ul.classList.remove("ck"); ul.querySelectorAll("li").forEach(function (x) { x.removeAttribute("data-c"); }); } else { ul.classList.add("ck"); ul.querySelectorAll(":scope>li").forEach(function (x) { x.setAttribute("data-c", "0"); }); } dirty(); return; }
    exec("insertUnorderedList");
    li = closest(window.getSelection().anchorNode, "LI");
    if (li) { li.parentNode.classList.add("ck"); li.parentNode.querySelectorAll(":scope>li").forEach(function (x) { if (!x.hasAttribute("data-c")) x.setAttribute("data-c", "0"); }); }
    dirty();
  }
  function closest(n, tag) { while (n && n !== (E && E.body)) { if (n.nodeType === 1 && n.tagName === tag) return n; n = n.parentNode; } return null; }
  function keys(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); ui.dirty = true; flush(); return; }
    if (e.key === "Tab") { var td = closest(window.getSelection().anchorNode, "TD") || closest(window.getSelection().anchorNode, "TH");
      if (td) { e.preventDefault(); var cells = Array.prototype.slice.call(closest(td, "TABLE").querySelectorAll("td,th")), i = cells.indexOf(td) + (e.shiftKey ? -1 : 1);
        if (i >= cells.length) { var tr = td.parentNode.cloneNode(true); tr.querySelectorAll("td,th").forEach(function (c) { var n = D.createElement("td"); n.innerHTML = "<br>"; c.replaceWith(n); }); closest(td, "TABLE").querySelector("tbody").appendChild(tr); cells = Array.prototype.slice.call(closest(td, "TABLE").querySelectorAll("td,th")); dirty(); }
        if (cells[i]) { var r = D.createRange(); r.selectNodeContents(cells[i]); r.collapse(true); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } return; }
      e.preventDefault(); exec(e.shiftKey ? "outdent" : "indent"); return; }
    if (e.key === "Enter") { // Enter ở dòng việc rỗng thì thoát danh sách việc; dòng việc mới luôn chưa xong
      var li = closest(window.getSelection().anchorNode, "LI");
      if (li && li.parentNode.classList.contains("ck")) setTimeout(function () { var n = closest(window.getSelection().anchorNode, "LI"); if (n && n.parentNode.classList.contains("ck")) n.setAttribute("data-c", "0"); }, 0);
      return;
    }
    if (e.key === " ") { // gõ tắt kiểu Markdown ở đầu dòng
      var s = window.getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      var node = s.anchorNode; if (!node || node.nodeType !== 3) return;
      var before = node.nodeValue.slice(0, s.anchorOffset), blk = node.parentNode;
      if (blk.firstChild !== node && blk !== E.body) return;
      var map = { "#": "H1", "##": "H2", "###": "H3", ">": "BLOCKQUOTE", "-": "ul", "*": "ul", "1.": "ol", "[]": "ck", "[ ]": "ck", "[x]": "ckx", "---": "hr" }, k = map[before.trim()];
      if (!k || before !== before.trimStart()) return;
      e.preventDefault(); node.nodeValue = node.nodeValue.slice(s.anchorOffset);
      var r = D.createRange(); r.setStart(node, 0); r.collapse(true); s.removeAllRanges(); s.addRange(r);
      if (k === "ul") exec("insertUnorderedList"); else if (k === "ol") exec("insertOrderedList");
      else if (k === "ck" || k === "ckx") { checklist(); var li2 = closest(window.getSelection().anchorNode, "LI"); if (li2 && k === "ckx") li2.setAttribute("data-c", "1"); }
      else if (k === "hr") exec("insertHorizontalRule"); else block(k);
      return;
    }
    if (e.key === "[") { var s2 = window.getSelection(), nd = s2.anchorNode; if (nd && nd.nodeType === 3 && nd.nodeValue.charAt(s2.anchorOffset - 1) === "[") { e.preventDefault(); nd.nodeValue = nd.nodeValue.slice(0, s2.anchorOffset - 1) + nd.nodeValue.slice(s2.anchorOffset);
      var rr = D.createRange(); rr.setStart(nd, Math.max(0, s2.anchorOffset - 1 < 0 ? 0 : Math.min(nd.nodeValue.length, s2.anchorOffset - 1))); rr.collapse(true); s2.removeAllRanges(); s2.addRange(rr); var keep = rr.cloneRange();
      notePicker(function (id) { var s3 = window.getSelection(); s3.removeAllRanges(); s3.addRange(keep); insertHTML("<a class=\"nl\" data-n=\"" + id + "\">" + esc(st.notes[id].m.t || "Ghi chú") + "</a>&nbsp;"); }); } }
  }
  function clicks(e) {
    var t = e.target;
    if (t.tagName === "LI" && t.parentNode.classList.contains("ck")) {
      var r = t.getBoundingClientRect();
      if (e.clientX - r.left < 26 && !E.ro) { t.setAttribute("data-c", t.getAttribute("data-c") === "1" ? "0" : "1"); dirty(); e.preventDefault(); return; }
    }
    var nl = t.closest && t.closest("a.nl"); if (nl) { e.preventDefault(); var id = nl.getAttribute("data-n"); if (st.notes[id]) openNote(id); else toast("Ghi chú này không còn", ""); return; }
    var at = t.closest && t.closest("a.att"); if (at) { e.preventDefault(); download(E.id, at.getAttribute("data-f"), at.getAttribute("data-n") || "tep", at.getAttribute("data-t")); return; }
    var a = t.closest && t.closest("a[href]"); if (a && (E.ro || e.ctrlKey || e.metaKey)) { e.preventDefault(); window.open(a.href, "_blank", "noopener"); }
  }
  function paste(e) {
    var dt = e.clipboardData; if (!dt) return;
    var files = Array.prototype.filter.call(dt.files || [], function (f) { return /^image\//.test(f.type); });
    if (files.length) { e.preventDefault(); files.forEach(function (f) { addImage(f, false); }); return; }
    var h = dt.getData("text/html"), t = dt.getData("text/plain");
    e.preventDefault();
    if (h) insertHTML(h); else if (t) { D.execCommand("insertText", false, t); dirty(); }
  }
  function drop(e) {
    var fs = e.dataTransfer && e.dataTransfer.files; if (!fs || !fs.length) return;
    e.preventDefault();
    Array.prototype.forEach.call(fs, function (f) { if (/^image\//.test(f.type)) addImage(f, false); else addFile(f); });
  }
  function pickFile(accept, cam, fn) {
    var i = el("input"); i.type = "file"; if (accept) i.accept = accept; if (cam) i.setAttribute("capture", "environment");
    i.onchange = function () { if (i.files[0]) fn(i.files[0]); }; i.click();
  }
  function withSaved() { ui.dirty = true; return flush().then(function () { if (!st.notes[E.id] || !st.notes[E.id].v) throw new Error("Ghi chú chưa lưu được"); return E.id; }); }
  function addImage(file, docMode) {
    var cur = E, sel = saveSel(); cur.sv.textContent = "Đang khóa và gửi ảnh…";
    withSaved().then(function (id) { return (file.size < 250000 && !docMode && /png|jpe?g|gif|webp/.test(file.type) ? readBytes(file) : shrinkImage(file, docMode)).then(function (b) { return upFile(id, b, file.type || "image/jpeg", file.name || "anh.jpg"); }); })
      .then(function (f) { if (E !== cur) return; restoreSel(sel); insertHTML("<img data-f=\"" + f.id + "\" alt=\"" + esc(f.n) + "\"><p><br></p>"); if (st.set.ocr) ocrAuto(cur, f.id, file); }, err);
  }
  function addFile(file) {
    if (file.size > maxFile()) return toast("Tệp lớn hơn " + maxLabel(), tooBig());
    var cur = E, sel = saveSel(); cur.sv.textContent = "Đang khóa và gửi tệp…";
    withSaved().then(function (id) { return readBytes(file).then(function (b) { return upFile(id, b, file.type || "application/octet-stream", file.name || "tep"); }); })
      .then(function (f) { if (E !== cur) return; restoreSel(sel); insertHTML("<a class=\"att\" data-f=\"" + f.id + "\" data-n=\"" + esc(f.n) + "\" data-t=\"" + esc(f.t) + "\" data-s=\"" + f.s + "\">" + esc(f.n) + " (" + size(f.s) + ")</a>&nbsp;"); }, err);
  }
  function saveSel() { var s = window.getSelection(); return s.rangeCount && E.body.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; }
  function restoreSel(r) { E.body.focus(); if (!r) { var rr = D.createRange(); rr.selectNodeContents(E.body); rr.collapse(false); r = rr; } var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
  function download(noteId, fid, name, mime) {
    fileUrl(noteId, fid, mime).then(function (u) { var a = el("a"); a.href = u; a.download = name; D.body.appendChild(a); a.click(); a.remove(); }, function (e) { if (e && e.drive) { driveToken(true).then(function () { download(noteId, fid, name, mime); }, err); } else toast("Không mở được tệp này", e && e.message ? e.message : ""); });
  }
  function recordUI() {
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast("Trình duyệt này chưa ghi âm được", "Hãy dùng Chrome, Edge hoặc Safari bản mới.");
    var sel = saveSel(), cur = E;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var types = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"], type = types.filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0] || "";
      var rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 24000 } : undefined), chunks = [], t0 = Date.now(), tick;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      var close = modal("Ghi âm", function (mb) {
        var r = el("div", "nt-rec"); r.appendChild(el("i")); var tm = el("b", null, "00:00"); r.appendChild(tm); r.appendChild(el("span", "meta", "Đang ghi. Tối đa khoảng 6 phút."));
        mb.appendChild(r);
        tick = setInterval(function () { var s = Math.floor((Date.now() - t0) / 1000); tm.textContent = pad(Math.floor(s / 60)) + ":" + pad(s % 60); if (s >= 380) stop(true); }, 500);
      }, function (mf, cl) { mf.appendChild(btn("btn", "Dừng và lưu", function () { stop(true); })); mf.appendChild(btn("btn alt", "Hủy", function () { stop(false); })); });
      var done = false;
      function stop(keep) {
        if (done) return; done = true; clearInterval(tick);
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); }); close();
          if (!keep || E !== cur) return;
          var blob = new Blob(chunks, { type: rec.mimeType || type || "audio/webm" }), name = "Ghi âm " + tdy() + " " + pad(new Date().getHours()) + "h" + pad(new Date().getMinutes()) + ".webm";
          cur.sv.textContent = "Đang khóa và gửi bản ghi âm…";
          withSaved().then(function (id) { return readBytes(blob).then(function (b) { return upFile(id, b, blob.type, name); }); })
            .then(function (f) { if (E !== cur) return; restoreSel(sel); insertHTML("<div class=\"aud\" data-f=\"" + f.id + "\" data-n=\"" + esc(f.n) + "\" data-t=\"" + esc(f.t) + "\">Bản ghi âm</div><p><br></p>"); }, err);
        };
        rec.stop();
      }
      rec.start(1000);
    }, function () { toast("Chưa được dùng micro", "Hãy cho phép trang dùng micro trong cài đặt trình duyệt rồi thử lại."); });
  }
  function notePicker(fn) {
    modal("Liên kết tới ghi chú", function (mb, close) {
      var inp = el("input"); inp.placeholder = "Gõ tên ghi chú"; inp.style.width = "100%"; inp.style.padding = "8px"; mb.appendChild(inp);
      var box = el("div"); box.style.marginTop = "8px"; mb.appendChild(box);
      function draw() { box.textContent = ""; var q = fold(inp.value);
        Object.keys(st.notes).map(function (k) { return st.notes[k]; }).filter(function (n) { return !n.m.tr && (!E || n.id !== E.id) && fold(n.m.t).indexOf(q) >= 0; })
          .sort(function (a, b) { return String(b.u).localeCompare(String(a.u)); }).slice(0, 30)
          .forEach(function (n) { var b = btn("btn alt", n.m.t || "Chưa đặt tiêu đề", function () { close(); fn(n.id); }); b.style.display = "block"; b.style.width = "100%"; b.style.textAlign = "left"; b.style.marginBottom = "4px"; box.appendChild(b); });
        if (!box.childNodes.length) box.appendChild(el("p", "meta", "Không có ghi chú nào khớp.")); }
      inp.oninput = draw; draw(); setTimeout(function () { inp.focus(); }, 0);
    });
  }
  function backlinks(id) {
    loadAll().then(function () {
      var list = Object.keys(st.bodies).filter(function (k) { return k !== id && st.notes[k] && !st.notes[k].m.tr && stats(st.bodies[k].h).links.indexOf(id) >= 0; });
      modal("Ghi chú nhắc đến ghi chú này", function (mb, close) {
        if (!list.length) mb.appendChild(el("p", "meta", "Chưa có ghi chú nào liên kết tới ghi chú này. Trong ghi chú khác, gõ [[ để liên kết."));
        list.forEach(function (k) { var b = btn("btn alt", st.notes[k].m.t || "Chưa đặt tiêu đề", function () { close(); openNote(k); }); b.style.display = "block"; b.style.width = "100%"; b.style.textAlign = "left"; b.style.marginBottom = "4px"; mb.appendChild(b); });
      });
    }, err);
  }
  function moreMenu(id) {
    var n = st.notes[id], ro = !canWrite() || n.m.tr;
    modal("Thao tác với ghi chú", function (mb, close) {
      function row(label, hint, fn) { var b = btn("btn alt", label, function () { close(); fn(); }); b.style.display = "block"; b.style.width = "100%"; b.style.textAlign = "left"; b.style.marginBottom = "6px"; if (hint) b.title = hint; mb.appendChild(b); }
      if (!ro && window.tnApp) row("Chuyển thành việc cần làm", "Tạo một việc trong danh sách việc, có hạn và nhắc việc", function () { flush(); window.tnApp.openEditor({ title: (n.m.t || n.m.sn || "Việc từ ghi chú").slice(0, 200), date: n.m.rm ? ymd(new Date(n.m.rm)) : ymd(new Date(Date.now() + 7 * 864e5)), rems: [1440, 60], status: "triage" }); });
      row("Lịch sử các bản", "Xem và khôi phục bản trước", function () { history(id); });
      if (!ro) row("Nhân bản ghi chú", "", function () { flush().then(function () { newNote(st.bodies[id].h.replace(/<img[^>]*>|<a class="att"[^>]*>.*?<\/a>|<div class="aud"[^>]*>.*?<\/div>/g, ""), (n.m.t || "") + " (bản sao)", { nb: n.m.nb, tg: (n.m.tg || []).slice() }); }); });
      if (!ro) row("Lưu làm mẫu", "Dùng nội dung này làm mẫu cho ghi chú sau", function () { flush().then(function () { var t = prompt("Tên mẫu", n.m.t || "Mẫu của tôi"); if (!t) return; st.set.tp.push({ id: rid(), t: t.slice(0, 80), h: serialNoFiles(st.bodies[id].h) }); saveSet().then(function () { toast("Đã lưu mẫu", t); }, err); }); });
      if (window.TN_KIND === "personal" && !n.m.tr) row("Hỏi Claude về ghi chú này", "Mở Claude bằng tài khoản Claude của bạn, kèm nội dung ghi chú", function () { flush().then(function () { askClaude(id); }); });
      if (shareAvail() && !n.m.tr) row("Chia sẻ riêng ghi chú này", "Tạo một đường dẫn riêng để người khác xem bản chụp ghi chú", function () { flush().then(function () { shareNote(id); }); });
      if (!n.m.tr && (n.m.fi || 0) > 0) row("Tìm chữ trong ảnh", "Máy này tự đọc chữ trong các ảnh của ghi chú để tìm kiếm được; ảnh không gửi đi đâu", function () { flush().then(function () { ocrNote(id); }); });
      row("In ghi chú", "", function () { flush().then(function () { printNote(id); }); });
      row("Tải về dạng trang web (.html)", "Mở được bằng mọi trình duyệt, kèm ảnh", function () { flush().then(function () { exportNotes([id], "html"); }); });
      row("Tải về dạng văn bản Markdown (.md)", "", function () { flush().then(function () { exportNotes([id], "md"); }); });
      if (!ro) row("Chuyển vào thùng rác", "Khôi phục được trong 30 ngày", function () { flush().then(function () { return metaPatch(id, { tr: Date.now() }); }).then(function () { emptyEditor(); root.classList.remove("ed"); }); });
    });
  }
  /* ---------- tìm chữ trong ảnh ----------
     Bộ nhận dạng chữ (mã nguồn mở, tiếng Việt) chạy ngay trong trình duyệt. Ảnh được mở khóa trên máy này rồi đọc tại chỗ, không gửi đi đâu.
     Chữ đọc được lưu kèm ảnh, nằm trong nội dung ghi chú nên cũng được khóa như phần còn lại, và ô tìm kiếm tìm được. */
  var OCR = { w: null, log: null };
  function ocrSimd() { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } }
  function loadScript(src) { return new Promise(function (ok, no) { if (window.Tesseract) return ok(); var x = D.createElement("script"); x.src = src; x.onload = function () { ok(); }; x.onerror = function () { no(new Error("Chưa tải được bộ nhận dạng chữ. Kiểm tra mạng rồi thử lại.")); }; D.head.appendChild(x); }); }
  function ocrWorker() {
    if (OCR.w) return OCR.w;
    if (typeof WebAssembly !== "object") return Promise.reject(new Error("Trình duyệt này chưa chạy được bộ nhận dạng chữ."));
    var o = location.origin;
    OCR.w = loadScript("/ocr/tesseract.min.js").then(function () {
      return window.Tesseract.createWorker("vie", 1, { workerPath: o + "/ocr/worker.min.js", workerBlobURL: false, corePath: o + "/ocr/core/tesseract-core-" + (ocrSimd() ? "simd-" : "") + "lstm.wasm.js", langPath: o + "/ocr/lang", gzip: true, logger: function (m) { if (OCR.log) OCR.log(m); } });
    });
    OCR.w.catch(function () { OCR.w = null; });
    return OCR.w;
  }
  function ocrText(blob) { return ocrWorker().then(function (w) { return w.recognize(blob); }).then(function (r) { return String((r && r.data && r.data.text) || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 20000); }); }
  function ocrAuto(cur, fid, file) { // ảnh mới thêm: đọc chữ ngầm khi người dùng đã bật
    ocrText(file).then(function (t) { if (E !== cur) return; var img = cur.body.querySelector('img[data-f="' + fid + '"]'); if (!img) return; img.setAttribute("data-ocr", t || " "); dirty(); }, function () { });
  }
  function ocrNote(id) {
    if (!E || E.id !== id) return openNote(id);
    var cur = E, ro = cur.ro || !canWrite(), imgs = Array.prototype.slice.call(cur.body.querySelectorAll("img[data-f]"));
    if (!imgs.length) return toast("Ghi chú này chưa có ảnh", "");
    modal("Tìm chữ trong ảnh", function (mb, close) {
      mb.appendChild(el("p", "meta", "Máy này tự đọc chữ trong " + imgs.length + " ảnh của ghi chú, ảnh không gửi đi đâu. Lần đầu dùng, trình duyệt tải bộ nhận dạng chữ khoảng 9 MB rồi giữ lại cho lần sau."));
      var pr = el("p", "meta", ""), out = el("pre", null, ""); out.style.whiteSpace = "pre-wrap"; out.style.maxHeight = "40vh"; out.style.overflow = "auto"; out.style.font = "inherit";
      mb.appendChild(pr); mb.appendChild(out);
      var lab = el("label", "meta"), cb = el("input"); cb.type = "checkbox"; cb.checked = !!st.set.ocr; lab.appendChild(cb); lab.appendChild(D.createTextNode(" Tự tìm chữ trong ảnh mới thêm (chạy trên máy này)"));
      cb.onchange = function () { st.set.ocr = cb.checked ? 1 : 0; saveSet().catch(err); };
      if (!ro) mb.appendChild(lab);
      var bar = el("div"); bar.style.marginTop = "10px"; mb.appendChild(bar);
      var parts = [], i = 0, again = false;
      function step() {
        if (E !== cur) return close();
        if (i >= imgs.length) return done();
        var img = imgs[i], have = img.getAttribute("data-ocr");
        if (have != null && !again) { parts.push(have.trim()); i++; return step(); }
        pr.textContent = "Đang đọc ảnh " + (i + 1) + "/" + imgs.length + "…";
        OCR.log = function (m) { if (m && m.status) pr.textContent = "Ảnh " + (i + 1) + "/" + imgs.length + ": " + (m.status === "recognizing text" ? "đang đọc chữ" : "đang chuẩn bị bộ nhận dạng") + " " + Math.round((m.progress || 0) * 100) + "%"; };
        getBytes(id, img.getAttribute("data-f")).then(function (b) { return ocrText(new Blob([b])); }).then(function (t) {
          parts.push(t); if (!ro) { img.setAttribute("data-ocr", t || " "); dirty(); } i++; step();
        }, function (e) { OCR.log = null; pr.textContent = (e && e.message) || "Chưa đọc được ảnh này."; if (e && e.drive) driveBanner(id); show(); });
      }
      function show() {
        var all = parts.filter(function (x) { return x; }).join("\n\n"); out.textContent = all || "Không thấy chữ nào trong ảnh.";
        bar.textContent = "";
        if (all) bar.appendChild(btn("btn alt", "Chép chữ", function () { (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(function () { toast("Đã chép chữ", ""); }, function () { toast("Bạn hãy chọn chữ trong khung rồi chép", ""); }); }));
        if (all && !ro) bar.appendChild(btn("btn alt", "Chèn chữ vào cuối ghi chú", function () { if (E !== cur) return close(); var d = el("div"); all.split(/\n{2,}/).forEach(function (p) { d.appendChild(el("p", null, p)); }); cur.body.appendChild(d); dirty(); close(); toast("Đã chèn chữ vào ghi chú", ""); }));
        bar.appendChild(btn("btn alt", "Đọc lại tất cả", function () { parts = []; i = 0; again = true; out.textContent = ""; bar.textContent = ""; step(); }));
      }
      function done() { OCR.log = null; pr.textContent = ro ? "Đã đọc xong. Ghi chú này chỉ xem nên chữ đọc được không lưu lại." : "Đã đọc xong. Chữ trong ảnh đã được lưu kèm ghi chú để ô tìm kiếm tìm được."; show(); }
      step();
    });
  }
  /* ---------- chia sẻ riêng một ghi chú ----------
     Máy này chụp ghi chú (tiêu đề, nội dung, ảnh), khóa bằng một khóa mới sinh ngẫu nhiên rồi gửi bản đã khóa lên.
     Khóa chỉ nằm sau dấu # của đường dẫn, trình duyệt không gửi phần đó về máy chủ. Ai có đủ đường dẫn thì xem được đến khi hết hạn hoặc bị thu hồi. */
  function shareAvail() { return st.enc && window.TN_KIND === "personal" && window.TN_ROLE === "owner"; }
  function b64u(a) { return TNE2E.b64(a).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function shareLink(sid, k) { return location.origin + "/s/" + sid + "#" + k; }
  function shareSnap(id, withImg) {
    var n = st.notes[id], t = D.createElement("template"); t.innerHTML = clean(st.bodies[id].h);
    var imgs = Array.prototype.slice.call(t.content.querySelectorAll("img[data-f]"));
    return Promise.all(imgs.map(function (im) {
      if (!withImg) { im.replaceWith(D.createTextNode("[Ảnh" + (im.getAttribute("alt") ? ": " + im.getAttribute("alt") : "") + "]")); return; }
      return toDataUrl(id, im.getAttribute("data-f"), "image/jpeg").then(function (u) { im.removeAttribute("data-f"); im.setAttribute("src", u); }, function () { im.replaceWith(D.createTextNode("[Ảnh không mở được]")); });
    })).then(function () {
      t.content.querySelectorAll("a.att").forEach(function (a) { var sp = el("span", "att", "Tệp đính kèm: " + (a.getAttribute("data-n") || "") + " (không kèm theo)"); a.replaceWith(sp); });
      t.content.querySelectorAll("div.aud").forEach(function (a) { a.replaceWith(el("p", null, "[Bản ghi âm: " + (a.getAttribute("data-n") || "") + ", không kèm theo]")); });
      t.content.querySelectorAll("a.nl").forEach(function (a) { a.replaceWith(D.createTextNode(a.textContent)); });
      var w = el("div"); w.appendChild(t.content.cloneNode(true));
      return { t: n.m.t || "", h: w.innerHTML, at: Date.now() };
    });
  }
  function shareNote(id) {
    var n = st.notes[id];
    modal("Chia sẻ riêng ghi chú này", function (mb, close) {
      mb.appendChild(el("p", null, "Tác nghiệp tạo một đường dẫn riêng tới bản chụp của ghi chú lúc này. Ai có đường dẫn đều xem được, không cần đăng nhập, đến khi hết hạn hoặc khi bạn thu hồi. Sửa ghi chú sau đó không làm thay đổi bản đã chia sẻ."));
      mb.appendChild(el("p", "meta", "Bản chụp được khóa trên máy này trước khi gửi lên. Khóa nằm trong chính đường dẫn, nên máy chủ không đọc được nội dung. Tệp đính kèm và bản ghi âm không được gửi kèm."));
      var f = el("div"); f.style.margin = "10px 0";
      var sel = el("select"); [["1", "Hết hạn sau 1 ngày"], ["7", "Hết hạn sau 7 ngày"], ["30", "Hết hạn sau 30 ngày"]].forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; sel.appendChild(op); }); sel.value = "7";
      var lb = el("label"); lb.style.display = "block"; lb.style.margin = "8px 0"; var cb = el("input"); cb.type = "checkbox"; cb.checked = true; lb.appendChild(cb); lb.appendChild(D.createTextNode(" Gửi kèm ảnh trong ghi chú"));
      f.appendChild(sel); f.appendChild(lb); mb.appendChild(f);
      var out = el("div"); mb.appendChild(out);
      var go = btn("btn", "Tạo đường dẫn", function () {
        go.disabled = true; go.textContent = "Đang tạo…";
        var sid = b64u(crypto.getRandomValues(new Uint8Array(16))), kraw;
        shareSnap(id, cb.checked).then(function (o) {
          if (S.bad(JSON.stringify(o))) throw new Error("Không chia sẻ nội dung có dấu độ mật (mật, tối mật, tuyệt mật).");
          if (JSON.stringify(o).length > 1.2e6) throw new Error("Ghi chú quá lớn để chia sẻ (tối đa khoảng 1,2 MB kể cả ảnh). Bạn hãy bỏ chọn Gửi kèm ảnh rồi thử lại.");
          kraw = crypto.getRandomValues(new Uint8Array(32));
          return crypto.subtle.importKey("raw", kraw, { name: "AES-GCM" }, false, ["encrypt"]).then(function (key) { return TNE2E.enc(key, "share:" + sid, o); });
        }).then(function (c) { return api("/notes/share", { sid: sid, nid: id, days: Number(sel.value), c: c }); })
          .then(function (j) {
            var k = b64u(kraw); st.set.sk = st.set.sk || {}; st.set.sk[sid] = k; saveSet().catch(function () { });
            out.textContent = ""; showLink(out, sid, k, j.exp); go.remove(); f.remove(); listShares(id, lst);
          }).catch(function (e) { go.disabled = false; go.textContent = "Tạo đường dẫn"; err(e); });
      });
      mb.appendChild(go);
      mb.appendChild(el("h4", null, "Các đường dẫn đang mở của ghi chú này"));
      var lst = el("div"); mb.appendChild(lst); listShares(id, lst);
    });
  }
  function showLink(box, sid, k, exp) {
    var u = shareLink(sid, k), inp = el("input"); inp.readOnly = true; inp.value = u; inp.style.width = "100%"; inp.onfocus = function () { inp.select(); };
    box.appendChild(inp);
    var cp = btn("btn", "Sao chép đường dẫn", function () { (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { cp.textContent = "Đã sao chép"; }, function () { inp.focus(); inp.select(); toast("Bạn hãy chép đường dẫn trong ô", ""); }); });
    cp.style.marginTop = "6px"; box.appendChild(cp);
    if (exp) box.appendChild(el("p", "meta", "Hết hạn lúc " + fullDate(new Date(exp).toISOString()) + ". Chỉ gửi đường dẫn cho người bạn muốn cho xem."));
  }
  function listShares(id, box) {
    box.textContent = "Đang tải…";
    api("/notes/shares").then(function (j) {
      box.textContent = ""; var sk = st.set.sk || {}, live = {}, mine = j.list.filter(function (x) { live[x.sid] = 1; return x.nid === id; });
      Object.keys(sk).forEach(function (s) { if (!live[s]) delete sk[s]; });
      if (!mine.length) { box.appendChild(el("p", "meta", "Chưa có đường dẫn nào.")); return; }
      mine.forEach(function (x) {
        var r = el("div"); r.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0";
        r.appendChild(el("span", "meta", "Tạo " + fullDate(x.u) + ", hết hạn " + fullDate(new Date(x.exp).toISOString())));
        if (sk[x.sid]) r.appendChild(btn("btn alt", "Sao chép", function () { var u = shareLink(x.sid, sk[x.sid]); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { toast("Đã sao chép đường dẫn", ""); }, function () { prompt("Đường dẫn", u); }); }));
        r.appendChild(btn("btn alt", "Thu hồi", function () { api("/notes/unshare", { sid: x.sid }).then(function () { delete sk[x.sid]; saveSet().catch(function () { }); toast("Đã thu hồi", "Đường dẫn này không mở được nữa."); listShares(id, box); }, err); }));
        box.appendChild(r);
      });
    }, function () { box.textContent = "Chưa tải được danh sách."; });
  }
  /* ---------- lưu trang web bằng một nút ----------
     Nút trên thanh dấu trang chép tiêu đề, địa chỉ và phần chữ đang bôi đen (hoặc phần bài chính) của trang đang xem,
     gửi sang trang nhận của Tác nghiệp. Ở đây nội dung được lọc như mọi ghi chú và chỉ thành ghi chú khi người dùng bấm Lưu. */
  function clipCode() {
    var O = JSON.stringify(location.origin);
    return "javascript:(function(){var O=" + O + ",s=getSelection(),h='',x=!!(s&&s.rangeCount&&!s.isCollapsed);if(x){var d=document.createElement('div');for(var i=0;i<s.rangeCount;i++)d.appendChild(s.getRangeAt(i).cloneContents());h=d.innerHTML}else{var a=document.querySelector('article')||document.querySelector('main')||document.body;h=a.innerHTML}"
      + "var m={tn:'clip',t:document.title.slice(0,300),u:location.href.slice(0,2000),h:h.slice(0,400000),s:x},w=window.open(O+'/clip','tnclip');if(!w){alert('Tr\\u00ecnh duy\\u1ec7t \\u0111\\u00e3 ch\\u1eb7n c\\u1eeda s\\u1ed5 m\\u1edbi');return}"
      + "var f=function(e){if(e.origin===O&&e.source===w&&e.data==='tn-clip-ready'){w.postMessage(m,O);removeEventListener('message',f)}};addEventListener('message',f)})();";
  }
  function clipHelp() {
    modal("Lưu trang web bằng một nút", function (mb) {
      mb.appendChild(el("p", null, "Trên máy tính: kéo nút dưới đây lên thanh dấu trang của trình duyệt. Khi đọc một trang web, bấm nút đó để lưu tiêu đề, địa chỉ và phần chữ của trang thành ghi chú. Nếu bạn bôi đen một đoạn trước khi bấm, chỉ đoạn đó được lưu."));
      var a = el("a", "btn", "Lưu vào Tác nghiệp"); a.setAttribute("href", clipCode()); a.style.display = "inline-block"; a.style.margin = "6px 0 10px";
      a.onclick = function (e) { e.preventDefault(); toast("Bạn hãy kéo nút này lên thanh dấu trang", "Bấm ở đây sẽ không chạy. Nếu không thấy thanh dấu trang, bấm Ctrl+Shift+B (máy Mac: Cmd+Shift+B)."); };
      mb.appendChild(a);
      mb.appendChild(el("p", null, "Trên điện thoại Android: mở Tác nghiệp bằng Chrome, chọn Thêm vào màn hình chính (Cài đặt ứng dụng). Sau đó, ở trang web bất kỳ, bấm Chia sẻ rồi chọn Tác nghiệp."));
      mb.appendChild(el("p", null, "Trên iPhone, iPad: Safari chưa cho trang web nhận nút Chia sẻ. Bạn chép đoạn mã bên dưới, tạo một dấu trang bất kỳ rồi sửa địa chỉ của dấu trang đó thành đoạn mã này."));
      var cp = btn("btn alt", "Chép đoạn mã của nút", function () { (navigator.clipboard ? navigator.clipboard.writeText(clipCode()) : Promise.reject()).then(function () { cp.textContent = "Đã chép"; }, function () { prompt("Đoạn mã", clipCode()); }); });
      mb.appendChild(cp);
      mb.appendChild(el("p", "meta", "Nút chỉ chạy khi bạn bấm, và chỉ gửi nội dung trang đang xem sang Tác nghiệp trên chính trình duyệt này. Ảnh trên trang không được lưu, chỉ giữ chữ và đường dẫn."));
    });
  }
  function pendingClip() {
    var m = /[?&]clip=([a-z0-9]{6,20})/.exec(location.search); if (!m) return;
    try { window.history.replaceState(null, "", location.pathname + location.hash); } catch (e) { }
    var raw = null; try { raw = localStorage.getItem("tn-clip:" + m[1]); localStorage.removeItem("tn-clip:" + m[1]); } catch (e) { }
    var o = null; try { o = JSON.parse(raw); } catch (e) { }
    if (!o || Date.now() - (o.at || 0) > 6e5) return toast("Không còn nội dung trang để lưu", "Bạn bấm nút lưu trên trang web lần nữa.");
    if (!canWrite()) return toast("Tài khoản này chỉ được xem", "");
    var src = /^https?:\/\//i.test(o.u || "") ? String(o.u) : "";
    var body = o.h != null ? clean(o.h) : String(o.x || "").split(/\n+/).filter(Boolean).map(function (l) { return "<p>" + esc(l) + "</p>"; }).join("");
    var title = String(o.t || "").trim() || (src ? src.replace(/^https?:\/\//, "").slice(0, 80) : "Trang web đã lưu");
    modal("Lưu trang web vào ghi chú?", function (mb) {
      mb.appendChild(el("p", null, title));
      if (src) mb.appendChild(el("p", "meta", src));
      mb.appendChild(el("p", "meta", textOf(body).slice(0, 300) + (textOf(body).length > 300 ? "…" : "")));
    }, function (mf, close) {
      mf.appendChild(btn("btn alt", "Bỏ qua", close));
      mf.appendChild(btn("btn", "Lưu thành ghi chú", function () {
        close();
        var head = src ? "<p>Nguồn: <a href=\"" + esc(src).replace(/"/g, "&quot;") + "\">" + esc(src) + "</a></p>" : "";
        var h = head + body; if (S.bad(textOf(h))) return toast("Không lưu nội dung có dấu độ mật", "");
        newNote(h, title.slice(0, 200), { tg: ["trang-web"] });
      }));
    });
  }

  /* ---------- trợ lý AI: dùng chính tài khoản Claude của người dùng ----------
     Tác nghiệp không gọi AI và không gửi ghi chú đi đâu. Chỉ khi người dùng bấm, máy này chép yêu cầu kèm nội dung ghi chú
     vào bộ nhớ tạm và mở claude.ai trong thẻ mới; người dùng xem lại rồi tự bấm gửi trong Claude. */
  var AI = [["Tóm tắt", "Tóm tắt ghi chú dưới đây thành 5 ý chính, viết tiếng Việt, ngắn gọn."],
    ["Rút ra việc cần làm", "Từ ghi chú dưới đây, liệt kê các việc cần làm, mỗi việc một dòng, có người phụ trách và hạn nếu ghi chú có nói."],
    ["Viết lại cho gọn, rõ", "Viết lại ghi chú dưới đây cho gọn và rõ hơn, giữ nguyên ý và số liệu, viết tiếng Việt."],
    ["Soạn thành văn bản báo cáo", "Dựa vào ghi chú dưới đây, soạn một bản báo cáo ngắn bằng tiếng Việt, văn phong hành chính."],
    ["Dịch sang tiếng Anh", "Dịch ghi chú dưới đây sang tiếng Anh, giữ định dạng danh sách nếu có."],
    ["Câu hỏi của tôi", ""]];
  function askClaude(id) {
    var n = st.notes[id], txt = textOf(st.bodies[id].h);
    modal("Hỏi Claude về ghi chú này", function (mb, close) {
      mb.appendChild(el("p", null, "Tác nghiệp mở Claude trong thẻ mới bằng tài khoản Claude của bạn và điền sẵn yêu cầu kèm nội dung ghi chú. Bạn xem lại rồi tự bấm gửi trong Claude. Tác nghiệp không tự gửi gì."));
      mb.appendChild(el("p", "meta", "Khi bạn gửi trong Claude, nội dung ghi chú rời khỏi lớp mã hóa của Tác nghiệp và được Anthropic xử lý theo điều khoản tài khoản Claude của bạn. Ảnh, tệp đính kèm không được gửi kèm. Không dùng cho nội dung bí mật."));
      var sel = el("select"); AI.forEach(function (a, i) { var o = el("option", null, a[0]); o.value = String(i); sel.appendChild(o); });
      var q = el("textarea"); q.rows = 3; q.style.cssText = "width:100%;margin-top:8px;display:none"; q.placeholder = "Bạn muốn Claude làm gì với ghi chú này?";
      sel.onchange = function () { q.style.display = AI[+sel.value][1] ? "none" : "block"; if (q.style.display === "block") q.focus(); };
      mb.appendChild(sel); mb.appendChild(q);
      var go = btn("btn", "Mở Claude", function () {
        var ask = AI[+sel.value][1] || q.value.trim(); if (!ask) { q.focus(); return; }
        var prompt = ask + "\n\nTiêu đề: " + (n.m.t || "Chưa đặt tiêu đề") + "\n\nNội dung:\n" + txt;
        if (S.bad(prompt)) { toast("Không gửi nội dung có dấu độ mật ra ngoài", "Ghi chú có dấu mật, tối mật hoặc tuyệt mật."); return; }
        var u = "https://claude.ai/new", qq = encodeURIComponent(prompt), fit = qq.length <= 6000;
        if (fit) u += "?q=" + qq;
        (navigator.clipboard ? navigator.clipboard.writeText(prompt) : Promise.reject()).catch(function () { });
        window.open(u, "_blank", "noopener"); close();
        toast(fit ? "Đã mở Claude" : "Đã mở Claude, bạn dán nội dung vào ô chat", fit ? "Nếu ô chat còn trống, bạn bấm Ctrl+V (hoặc giữ ngón tay rồi chọn Dán) để dán yêu cầu đã chép sẵn." : "Ghi chú dài nên không điền sẵn được. Yêu cầu và nội dung đã được chép, bạn bấm Ctrl+V (hoặc giữ ngón tay rồi chọn Dán).");
      });
      go.style.marginTop = "10px"; mb.appendChild(go);
    });
  }
  function serialNoFiles(h) { var t = D.createElement("template"); t.innerHTML = h; t.content.querySelectorAll("img,a.att,div.aud").forEach(function (x) { x.remove(); }); return clean(t.innerHTML); }
  function history(id) {
    api("/notes/hist?id=" + id).then(function (j) {
      modal("Lịch sử các bản", function (mb, close) {
        if (!j.list.length) { mb.appendChild(el("p", "meta", "Chưa có bản cũ. Phần mềm giữ tối đa 10 bản trước, cách nhau ít nhất 5 phút sửa.")); return; }
        var g = el("div", "nt-hist"), lst = el("div", "lst"), pv = el("div", "pv nt-body"); g.appendChild(lst); g.appendChild(pv); mb.appendChild(g);
        var chosen = null, act = el("div"); act.style.marginTop = "10px"; mb.appendChild(act);
        j.list.forEach(function (x, i) {
          var b = btn(null, fullDate(x.u) + (x.by ? " · " + x.by : ""), function () {
            lst.querySelectorAll("button").forEach(function (y) { y.classList.remove("on"); }); b.classList.add("on");
            pv.textContent = "Đang mở…";
            api("/notes/hget?id=" + id + "&t=" + x.t).then(function (r) { return S.open(A.b(id), r.b); }).then(function (b2) { chosen = clean(b2.h || ""); pv.innerHTML = chosen; hydrate(pv, id); }, function () { pv.textContent = "Không mở được bản này."; });
          });
          lst.appendChild(b); if (i === 0) setTimeout(function () { b.click(); }, 0);
        });
        if (canWrite() && !st.notes[id].m.tr) act.appendChild(btn("btn", "Khôi phục bản đang xem", function () {
          if (chosen == null) return; var n = st.notes[id], sx = stats(chosen);
          putNote(id, Object.assign({}, n.m, { sn: textOf(chosen).slice(0, 180), ck: sx.ck, fi: sx.img, fa: sx.att }), chosen, n.v).then(function () { close(); openNote(id); toast("Đã khôi phục", "Bản hiện tại trước đó vẫn có trong lịch sử."); }, err);
        }));
      });
    }, err);
  }
  function printNote(id) {
    var n = st.notes[id], box = el("div", "nt-printbox"); box.appendChild(el("h1", null, n.m.t || ""));
    var b = el("div"); b.innerHTML = clean(st.bodies[id].h); box.appendChild(b);
    var srcImgs = E && E.id === id ? E.body.querySelectorAll("img[data-f]") : [];
    b.querySelectorAll("img[data-f]").forEach(function (im, i) { if (srcImgs[i] && srcImgs[i].src) im.src = srcImgs[i].src; im.style.maxWidth = "100%"; });
    D.body.appendChild(box); D.body.classList.add("nt-print");
    var done = function () { D.body.classList.remove("nt-print"); box.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done); setTimeout(function () { window.print(); setTimeout(done, 1500); }, 300);
  }

  /* ---------- xuất, nhập ---------- */
  function saveAs(name, data, mime) { var u = URL.createObjectURL(new Blob([data], { type: mime })), a = el("a"); a.href = u; a.download = name; D.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function fname(s) { return (String(s || "ghi-chu").replace(/[\\/:*?"<>|]+/g, " ").trim() || "ghi-chu").slice(0, 80); }
  function toDataUrl(noteId, fid, mime) { return getBytes(noteId, fid).then(function (b) { var s = ""; for (var i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return "data:" + (mime || "image/jpeg") + ";base64," + btoa(s); }); }
  function toMd(html) {
    var t = D.createElement("template"); t.innerHTML = html;
    function inl(n) { return Array.prototype.map.call(n.childNodes, function (c) { if (c.nodeType === 3) return c.nodeValue.replace(/([*_`[\]])/g, "\\$1"); if (c.nodeType !== 1) return ""; var tg = c.tagName, x = inl(c);
      if (tg === "B" || tg === "STRONG") return x ? "**" + x + "**" : ""; if (tg === "I" || tg === "EM") return x ? "*" + x + "*" : ""; if (tg === "S" || tg === "STRIKE" || tg === "DEL") return "~~" + x + "~~"; if (tg === "CODE") return "`" + c.textContent + "`";
      if (tg === "A") return c.classList.contains("att") ? "[Tệp: " + (c.getAttribute("data-n") || "") + "]" : c.classList.contains("nl") ? "[[" + c.textContent + "]]" : "[" + x + "](" + (c.getAttribute("href") || "") + ")";
      if (tg === "IMG") return "[Ảnh: " + (c.getAttribute("alt") || "") + "]"; if (tg === "BR") return "  \n"; return x; }).join(""); }
    function blk(n, depth) { var out = [];
      Array.prototype.forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) { if (c.nodeValue.trim()) out.push(c.nodeValue.trim()); return; } if (c.nodeType !== 1) return; var tg = c.tagName;
        if (/^H[1-3]$/.test(tg)) out.push("#".repeat(+tg[1]) + " " + inl(c));
        else if (tg === "UL" || tg === "OL") { var lines = []; Array.prototype.forEach.call(c.children, function (li, i) { var mk = c.classList.contains("ck") ? "- [" + (li.getAttribute("data-c") === "1" ? "x" : " ") + "] " : tg === "OL" ? (i + 1) + ". " : "- ";
          var sub = Array.prototype.filter.call(li.children, function (x) { return x.tagName === "UL" || x.tagName === "OL"; }); var cl = li.cloneNode(true); Array.prototype.forEach.call(cl.querySelectorAll(":scope>ul,:scope>ol"), function (x) { x.remove(); });
          lines.push("  ".repeat(depth) + mk + inl(cl)); sub.forEach(function (s) { lines.push(blk({ childNodes: [s] }, depth + 1)); }); }); out.push(lines.join("\n")); }
        else if (tg === "BLOCKQUOTE") out.push(inl(c).split("\n").map(function (l) { return "> " + l; }).join("\n"));
        else if (tg === "PRE") out.push("```\n" + c.textContent + "\n```");
        else if (tg === "HR") out.push("---");
        else if (tg === "TABLE") { var rows = Array.prototype.map.call(c.querySelectorAll("tr"), function (tr) { return "| " + Array.prototype.map.call(tr.children, function (td) { return inl(td).replace(/\|/g, "\\|").replace(/\n/g, " "); }).join(" | ") + " |"; }); if (rows.length) rows.splice(1, 0, "|" + rows[0].split("|").slice(1, -1).map(function () { return " --- "; }).join("|") + "|"); out.push(rows.join("\n")); }
        else if (tg === "DIV" && c.classList.contains("aud")) out.push("[Bản ghi âm: " + (c.getAttribute("data-n") || "") + "]");
        else if (tg === "DIV" && Array.prototype.some.call(c.children, function (x) { return /^(P|DIV|UL|OL|H[1-3]|TABLE|PRE|BLOCKQUOTE)$/.test(x.tagName); })) out.push(blk(c, depth));
        else { var s = inl(c); if (s.trim()) out.push(s); }
      });
      return out.join(depth ? "\n" : "\n\n"); }
    return blk(t.content, 0).replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  function exportNotes(ids, kind) {
    toast("Đang chuẩn bị tệp tải về…", "Ghi chú được mở khóa trên máy này rồi mới lưu ra tệp.");
    getBodies(ids).then(function () {
      if (kind === "md") {
        var md = ids.map(function (id) { var n = st.notes[id]; return "# " + (n.m.t || "Chưa đặt tiêu đề") + "\n\n" + ((n.m.tg || []).length ? "Thẻ: " + n.m.tg.map(function (x) { return "#" + x; }).join(" ") + "\n\n" : "") + toMd(st.bodies[id].h); }).join("\n\n---\n\n");
        saveAs(fname(ids.length === 1 ? st.notes[ids[0]].m.t : "ghi-chu-tac-nghiep") + ".md", md, "text/markdown;charset=utf-8"); return;
      }
      return ids.reduce(function (p, id) {
        return p.then(function (acc) {
          var n = st.notes[id], t = D.createElement("template"); t.innerHTML = clean(st.bodies[id].h);
          return Promise.all(Array.prototype.map.call(t.content.querySelectorAll("img[data-f]"), function (im) { return toDataUrl(id, im.getAttribute("data-f"), "image/jpeg").then(function (u) { im.setAttribute("src", u); }, function () { }); })).then(function () {
            t.content.querySelectorAll("a.att").forEach(function (a) { a.removeAttribute("contenteditable"); a.textContent = "[Tệp đính kèm: " + (a.getAttribute("data-n") || "") + ", tải riêng trong Tác nghiệp]"; });
            t.content.querySelectorAll("div.aud").forEach(function (a) { a.removeAttribute("contenteditable"); a.textContent = "[Bản ghi âm: " + (a.getAttribute("data-n") || "") + ", nghe trong Tác nghiệp]"; });
            var wrap = el("div"); wrap.appendChild(t.content.cloneNode(true));
            return acc + "<article><h1>" + esc(n.m.t || "Chưa đặt tiêu đề") + "</h1><p class=\"m\">Tạo " + esc(fullDate(n.m.c)) + " · Sửa " + esc(fullDate(n.u)) + ((n.m.tg || []).length ? " · " + esc(n.m.tg.map(function (x) { return "#" + x; }).join(" ")) : "") + "</p>" + wrap.innerHTML + "</article>";
          });
        });
      }, Promise.resolve("")).then(function (h) {
        var doc = "<!DOCTYPE html><html lang=\"vi\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(ids.length === 1 ? st.notes[ids[0]].m.t || "Ghi chú" : "Ghi chú Tác nghiệp") + "</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#222}article{border-bottom:1px solid #ddd;padding-bottom:20px;margin-bottom:24px}.m{color:#777;font-size:13px}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}ul.ck{list-style:none;padding-left:4px}ul.ck li::before{content:'\\2610  '}ul.ck li[data-c='1']::before{content:'\\2611  '}ul.ck li[data-c='1']{text-decoration:line-through;color:#777}blockquote{border-left:3px solid #c9a44a;margin:8px 0;padding:2px 12px;color:#555}pre{background:#f4f4f4;padding:8px;white-space:pre-wrap}a.nl{background:#f5ead0;padding:0 4px}</style></head><body>" + h + "</body></html>";
        saveAs(fname(ids.length === 1 ? st.notes[ids[0]].m.t : "ghi-chu-tac-nghiep") + ".html", doc, "text/html;charset=utf-8");
      });
    }).catch(err);
  }
  function exportAll() {
    var ids = Object.keys(st.notes).filter(function (k) { return !st.notes[k].m.tr; });
    if (!ids.length) return toast("Chưa có ghi chú để xuất", "");
    modal("Xuất tất cả ghi chú", function (mb) { mb.appendChild(el("p", null, ids.length + " ghi chú sẽ được mở khóa trên máy này rồi lưu thành một tệp. Hãy cất tệp ở nơi an toàn vì tệp không còn được khóa.")); },
      function (mf, close) { mf.appendChild(btn("btn", "Trang web (.html), kèm ảnh", function () { close(); exportNotes(ids, "html"); })); mf.appendChild(btn("btn alt", "Markdown (.md)", function () { close(); exportNotes(ids, "md"); })); mf.appendChild(btn("btn alt", "Hủy", close)); });
  }
  function importUI() {
    modal("Nhập ghi chú từ tệp", function (mb, close) {
      mb.appendChild(el("p", null, "Chọn một hoặc nhiều tệp. Nhận tệp xuất từ ứng dụng ghi chú khác dạng .enex (kèm ảnh và tệp đính kèm, mỗi tệp tối đa " + maxLabel() + "), và tệp .md, .txt, .html. Mỗi tệp .enex được đưa vào một sổ mới cùng tên."));
      var i = el("input"); i.type = "file"; i.multiple = true; i.accept = ".enex,.md,.markdown,.txt,.html,.htm,text/plain,text/markdown,text/html"; mb.appendChild(i);
      var log = el("div", "meta"); log.style.marginTop = "10px"; log.style.display = "block"; mb.appendChild(log);
      i.onchange = function () { var fs = Array.prototype.slice.call(i.files); i.disabled = true; runImport(fs, function (s) { log.textContent = s; }).then(function (r) { log.textContent = "Xong: đã nhập " + r.ok + " ghi chú" + (r.skip ? ", bỏ qua " + r.skip + " ảnh hoặc tệp quá lớn" : "") + (r.bad ? ", " + r.bad + " ghi chú không nhập được" : "") + "."; paint(); }, function (e) { log.textContent = "Dừng lại: " + (e.message || "lỗi"); paint(); }); };
    });
  }
  function readText(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { no(new Error("Không đọc được " + f.name)); }; r.readAsText(f); }); }
  function runImport(files, say) {
    var res = { ok: 0, skip: 0, bad: 0 };
    return files.reduce(function (p, f) {
      return p.then(function () { return readText(f); }).then(function (txt) {
        var base = f.name.replace(/\.[^.]+$/, "");
        if (/\.enex$/i.test(f.name)) return importEnex(txt, base, res, say);
        var h = /\.html?$/i.test(f.name) ? clean(txt) : /\.(md|markdown)$/i.test(f.name) ? mdToHtml(txt) : txt.split(/\n{2,}/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("");
        say("Đang nhập " + f.name + "…");
        return makeNote(base, h, { c: new Date(f.lastModified || Date.now()).toISOString() }).then(function () { res.ok++; }, function (e) { if (e && e.status === 413 && e.j && e.j.quota) throw e; res.bad++; });
      });
    }, Promise.resolve()).then(function () { return res; });
  }
  function makeNote(title, h, extra) {
    var id = rid(), m = Object.assign({ t: String(title || "").slice(0, 300), nb: "", tg: [], c: new Date().toISOString() }, extra || {});
    var sx = stats(h); m.sn = textOf(h).slice(0, 180); m.ck = sx.ck; m.fi = sx.img; m.fa = sx.att;
    return putNote(id, m, h).then(function () { return id; });
  }
  function enDate(s) { var m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(s || ""); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6])).toISOString() : new Date().toISOString(); }
  function importEnex(xml, base, res, say) {
    var doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) { res.bad++; return Promise.resolve(); }
    var notes = Array.prototype.slice.call(doc.getElementsByTagName("note")), nbId = rid();
    st.set.nb.push({ id: nbId, t: base.slice(0, 80) });
    return saveSet().then(function () {
      return notes.reduce(function (p, nn, idx) {
        return p.then(function () {
          say("Đang nhập " + (idx + 1) + "/" + notes.length + " từ " + base + "…");
          var title = txt(nn, "title"), content = txt(nn, "content"), tags = Array.prototype.map.call(nn.getElementsByTagName("tag"), function (t) { return t.textContent.trim().slice(0, 40); }).filter(Boolean).slice(0, 20);
          var res2 = Array.prototype.map.call(nn.getElementsByTagName("resource"), function (r) { var d = r.getElementsByTagName("data")[0]; var b64 = d ? d.textContent.replace(/\s+/g, "") : ""; var fnm = r.getElementsByTagName("file-name")[0];
            return { b64: b64, mime: txt(r, "mime") || "application/octet-stream", name: fnm ? fnm.textContent : "tep" }; });
          var id = rid(), enml = new DOMParser().parseFromString(content || "<en-note/>", "application/xml"), noteEl = enml.documentElement;
          var m = { t: title.slice(0, 300), nb: nbId, tg: tags, c: enDate(txt(nn, "created")) };
          var tmp = clean("<p>(Đang nhập)</p>");
          return putNote(id, Object.assign({ sn: "" }, m), tmp).then(function () {
            var map = {};
            return res2.reduce(function (q, r) {
              return q.then(function () {
                var bytes; try { bytes = window.TNE2E.ub64(r.b64); } catch (e) { res.skip++; return; }
                map[md5(bytes)] = null;
                var key = md5(bytes);
                var go = /^image\//.test(r.mime) && bytes.length > maxFile() ? shrinkImage(new Blob([bytes], { type: r.mime }), false) : Promise.resolve(bytes);
                return go.then(function (b) { if (b.length > maxFile()) { res.skip++; return; } return upFile(id, b, r.mime, r.name).then(function (f) { map[key] = f; }); }).catch(function (e) { if (e && e.status === 413 && e.j && e.j.quota) throw e; res.skip++; });
              });
            }, Promise.resolve()).then(function () {
              var h = clean(enmlToHtml(noteEl, map)), sx = stats(h);
              return putNote(id, Object.assign({}, m, { sn: textOf(h).slice(0, 180), ck: sx.ck, fi: sx.img, fa: sx.att }), h, st.notes[id].v);
            }).then(function () { res.ok++; });
          }).catch(function (e) { if (e && e.status === 413 && e.j && e.j.quota) throw e; res.bad++; });
        });
      }, Promise.resolve());
    });
  }
  function txt(n, tag) { var x = n.getElementsByTagName(tag)[0]; return x ? x.textContent : ""; }
  function enmlToHtml(root0, map) { // chuyển nội dung ENML sang HTML của Tác nghiệp
    function walk(n) {
      return Array.prototype.map.call(n.childNodes, function (c) {
        if (c.nodeType === 3 || c.nodeType === 4) return esc(c.nodeValue);
        if (c.nodeType !== 1) return "";
        var tg = c.localName.toLowerCase();
        if (tg === "en-todo") return "\uE000TODO" + (c.getAttribute("checked") === "true" ? "1" : "0") + "\uE001";
        if (tg === "en-media") { var f = map[c.getAttribute("hash")]; if (!f) return ""; return /^image\//.test(f.t) ? "<img data-f=\"" + f.id + "\" alt=\"" + esc(f.n) + "\">" : /^audio\//.test(f.t) ? "<div class=\"aud\" data-f=\"" + f.id + "\" data-n=\"" + esc(f.n) + "\" data-t=\"" + esc(f.t) + "\"></div>" : "<a class=\"att\" data-f=\"" + f.id + "\" data-n=\"" + esc(f.n) + "\" data-t=\"" + esc(f.t) + "\" data-s=\"" + f.s + "\">" + esc(f.n) + "</a>"; }
        if (tg === "en-crypt") return "<p>(Đoạn đã khóa bằng mật khẩu riêng ở ứng dụng cũ, không nhập được)</p>";
        if (tg === "en-note") return walk(c);
        var inner = walk(c), attrs = "";
        if (tg === "a") { var h = safeHref(c.getAttribute("href")); if (h) attrs = " href=\"" + esc(h) + "\""; }
        return "<" + tg + attrs + ">" + inner + "</" + tg + ">";
      }).join("");
    }
    var h = walk(root0);
    // dòng có ô đánh dấu thành danh sách việc
    var t = D.createElement("template"); t.innerHTML = h;
    var lines = [];
    function flushLines(parent, before) { if (!lines.length) return; var ul = D.createElement("ul"); ul.className = "ck"; lines.forEach(function (l) { var li = D.createElement("li"); li.setAttribute("data-c", l[0]); li.innerHTML = l[1]; ul.appendChild(li); }); parent.insertBefore(ul, before); lines = []; }
    Array.prototype.slice.call(t.content.querySelectorAll("div,p,li")).forEach(function (d) {
      if (d.innerHTML.indexOf("\uE000TODO") < 0) return;
      var parts = d.innerHTML.split(/\uE000TODO([01])\uE001/);
      if (parts.length < 3) return;
      var head = parts[0], out = D.createElement("ul"); out.className = "ck";
      for (var i = 1; i < parts.length; i += 2) { var li = D.createElement("li"); li.setAttribute("data-c", parts[i]); li.innerHTML = parts[i + 1] || ""; out.appendChild(li); }
      if (head.replace(/<[^>]*>/g, "").trim()) { var p = D.createElement("p"); p.innerHTML = head; d.parentNode.insertBefore(p, d); }
      d.replaceWith(out);
    });
    flushLines(t.content, null);
    var w = D.createElement("div"); w.appendChild(t.content.cloneNode(true));
    // gộp các danh sách việc liền nhau
    Array.prototype.slice.call(w.querySelectorAll("ul.ck")).forEach(function (u) { var nx = u.nextElementSibling; while (nx && nx.tagName === "UL" && nx.classList.contains("ck")) { while (nx.firstChild) u.appendChild(nx.firstChild); var r = nx; nx = nx.nextElementSibling; r.remove(); } });
    return w.innerHTML.replace(/\uE000TODO[01]\uE001/g, "");
  }
  function mdToHtml(md) {
    var lines = String(md).replace(/\r/g, "").split("\n"), out = [], list = null, code = null;
    function inline(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>").replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, function (m, t, u) { return "<a href=\"" + u.replace(/"/g, "") + "\">" + t + "</a>"; }); }
    function close() { if (list) { out.push("</" + list + ">"); list = null; } }
    lines.forEach(function (l) {
      if (code !== null) { if (/^```/.test(l)) { out.push("<pre>" + esc(code.join("\n")) + "</pre>"); code = null; } else code.push(l); return; }
      if (/^```/.test(l)) { close(); code = []; return; }
      var m;
      if ((m = /^(#{1,3})\s+(.*)$/.exec(l))) { close(); out.push("<h" + m[1].length + ">" + inline(m[2]) + "</h" + m[1].length + ">"); return; }
      if ((m = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(l))) { if (list !== "ul class=\"ck\"") { close(); out.push("<ul class=\"ck\">"); list = "ul class=\"ck\""; } out.push("<li data-c=\"" + (m[1] === " " ? 0 : 1) + "\">" + inline(m[2]) + "</li>"); return; }
      if ((m = /^\s*[-*+]\s+(.*)$/.exec(l))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } out.push("<li>" + inline(m[1]) + "</li>"); return; }
      if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push("<li>" + inline(m[1]) + "</li>"); return; }
      close();
      if ((m = /^>\s?(.*)$/.exec(l))) { out.push("<blockquote>" + inline(m[1]) + "</blockquote>"); return; }
      if (/^(-{3,}|\*{3,})$/.test(l.trim())) { out.push("<hr>"); return; }
      if (l.trim()) out.push("<p>" + inline(l) + "</p>");
    });
    close(); if (code) out.push("<pre>" + esc(code.join("\n")) + "</pre>");
    return clean(out.join("").replace(/<\/?ul class="ck">/g, function (x) { return x === "</ul class=\"ck\">" ? "</ul>" : x; }));
  }
  /* MD5 (RFC 1321), chỉ để khớp ảnh với vị trí của nó trong tệp .enex */
  function md5(bytes) {
    var K = [], s = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
    for (var i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    var n = bytes.length, len = ((n + 8) >>> 6) + 1 << 4, W = new Uint32Array(len);
    for (i = 0; i < n; i++) W[i >> 2] |= bytes[i] << ((i % 4) * 8);
    W[n >> 2] |= 0x80 << ((n % 4) * 8); W[len - 2] = (n * 8) >>> 0; W[len - 1] = Math.floor(n / 536870912);
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (var j = 0; j < len; j += 16) {
      var a = a0, b = b0, c = c0, d = d0;
      for (i = 0; i < 64; i++) {
        var f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; } else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; } else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        var tmp = d; d = c; c = b; var x = (a + f + K[i] + W[j + g]) >>> 0; b = (b + ((x << s[i]) | (x >>> (32 - s[i])))) >>> 0; a = tmp;
      }
      a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
    }
    return [a0, b0, c0, d0].map(function (v) { var h = ""; for (var k = 0; k < 4; k++) h += ((v >>> (k * 8)) & 255).toString(16).padStart(2, "0"); return h; }).join("");
  }

  /* ---------- sổ ghi chú ---------- */
  function addNotebook() { var t = prompt("Tên sổ ghi chú mới", ""); if (!t || !t.trim()) return; var nb = { id: rid(), t: t.trim().slice(0, 80) }; st.set.nb.push(nb); saveSet().then(function () { setFilter({ k: "nb", id: nb.id }); }, err); }
  function editNotebook(nb) {
    modal("Sổ ghi chú: " + nb.t, function (mb) {
      mb.appendChild(el("p", "meta", "Đổi tên sổ, đặt làm sổ mặc định cho ghi chú mới, hoặc bỏ sổ. Bỏ sổ không xóa ghi chú bên trong."));
    }, function (mf, close) {
      mf.appendChild(btn("btn alt", "Đổi tên", function () { var t = prompt("Tên mới", nb.t); if (!t || !t.trim()) return; nb.t = t.trim().slice(0, 80); saveSet().then(function () { close(); paint(); }, err); }));
      mf.appendChild(btn("btn alt", st.set.def === nb.id ? "Bỏ mặc định" : "Đặt làm mặc định", function () { st.set.def = st.set.def === nb.id ? "" : nb.id; saveSet().then(function () { close(); paint(); }, err); }));
      mf.appendChild(btn("btn alt", "Bỏ sổ", function () { if (!confirm("Bỏ sổ \"" + nb.t + "\"? Các ghi chú trong sổ vẫn còn, chuyển về không thuộc sổ nào.")) return; st.set.nb = st.set.nb.filter(function (x) { return x !== nb; }); if (st.set.def === nb.id) st.set.def = "";
        saveSet().then(function () { return Promise.all(Object.keys(st.notes).filter(function (k) { return st.notes[k].m.nb === nb.id; }).map(function (k) { var n = st.notes[k]; return putNote(k, Object.assign({}, n.m, { nb: "" }), undefined, n.v); })); }).then(function () { close(); setFilter({ k: "all" }); }, err); }));
      mf.appendChild(btn("btn alt", "Đóng", close));
    });
  }
  function helpUI() {
    modal("Cách dùng nhanh", function (mb) {
      [["Gõ tắt đầu dòng", "# đề mục lớn, ## đề mục vừa, - gạch đầu dòng, 1. đánh số, [] việc cần làm, > trích dẫn, --- đường kẻ, rồi bấm dấu cách."],
        ["Việc cần làm", "Bấm vào ô vuông bên trái để đánh dấu xong. Mục Còn việc chưa xong gom mọi ghi chú còn việc dở."],
        ["Liên kết ghi chú", "Gõ [[ rồi chọn ghi chú. Cuối mỗi ghi chú có nút xem các ghi chú nhắc đến nó."],
        ["Tìm kiếm", "Gõ từ khóa, không cần dấu. \"cụm từ\" để tìm nguyên cụm, -từ để loại trừ, the:họp theo thẻ, so:tên sổ theo sổ, co:viec, co:tep, co:anh, co:nhac."],
        ["Ảnh, tệp, ghi âm", "Dán hoặc kéo thả ảnh vào ghi chú. Chụp tài liệu làm rõ chữ trên giấy. Mỗi tệp tối đa 1,2 MB; tài khoản cá nhân đã bật mã hóa tới 10 MB, bật lưu vào Google Drive thì tới 50 MB mỗi tệp."],
        ["Phím tắt", "Ctrl+S lưu ngay, Ctrl+B đậm, Ctrl+I nghiêng, Tab trong bảng để sang ô kế tiếp. Ghi chú tự lưu sau khi ngừng gõ."],
        ["Bảo mật", st.enc ? "Ghi chú được mã hóa khi lưu, khóa của không gian cá nhân do máy chủ Tác nghiệp giữ. Chỉ chủ tài khoản và Claude (khi anh/chị đã nối) đọc được qua phần mềm. Không lưu nội dung mật lên phần mềm." : "Ghi chú ở không gian này mọi thành viên cùng xem. Không lưu nội dung mật lên phần mềm."]
      ].forEach(function (x) { var p = el("p"); p.appendChild(el("b", null, x[0] + ": ")); p.appendChild(D.createTextNode(x[1])); mb.appendChild(p); });
    });
  }

  /* ---------- nhắc hẹn ---------- */
  function remindTick() {
    if (!st.loaded) return;
    var now = Date.now();
    Object.keys(st.notes).forEach(function (id) {
      var m = st.notes[id].m; if (!m.rm || m.rmd || m.tr) return;
      var t = new Date(m.rm).getTime(); if (isNaN(t) || t > now || now - t > 864e5) return;
      toast("Nhắc hẹn: " + (m.t || "Ghi chú"), m.sn || "");
      try { if (window.Notification && Notification.permission === "granted") new Notification("Nhắc hẹn: " + (m.t || "Ghi chú"), { body: (m.sn || "").slice(0, 120), tag: "nt-" + id }); } catch (e) { }
      if (canWrite()) metaPatch(id, { rmd: 1 });
      else m.rmd = 1;
    });
  }

  /* ---------- gắn vào màn hình ---------- */
  function mount(v) {
    css();
    root = el("div", "nt");
    root.appendChild(el("aside", "nt-side"));
    var list = el("section", "nt-list"), lh = el("div", "nt-lh"); lh.appendChild(el("h3"));
    var row = el("div", "row"), q = el("input"); q.type = "search"; q.placeholder = "Tìm trong ghi chú"; q.setAttribute("aria-label", "Tìm trong ghi chú"); q.value = ui.q;
    var qt; q.oninput = function () { clearTimeout(qt); qt = setTimeout(function () { ui.q = q.value.trim(); ensureSearch(); }, 250); };
    var sort = el("select"); sort.setAttribute("aria-label", "Sắp xếp"); [["u", "Mới sửa"], ["c", "Mới tạo"], ["t", "Tên A-Z"]].forEach(function (o) { var x = el("option", null, o[1]); x.value = o[0]; sort.appendChild(x); }); sort.value = ui.sort;
    sort.onchange = function () { ui.sort = sort.value; paintList(); };
    row.appendChild(q); row.appendChild(sort);
    var save = btn("ib", "Lưu", function () { if (!ui.q) return toast("Gõ từ khóa trước", "Rồi bấm Lưu để giữ cách tìm này ở danh mục bên trái."); var t = prompt("Tên cho cách tìm này", ui.q); if (!t) return; st.set.ss.push({ id: rid(), t: t.slice(0, 60), q: ui.q }); saveSet().then(paint, err); }, "Lưu cách tìm này");
    save.style.border = "1px solid var(--line)"; save.style.background = "none"; save.style.borderRadius = "7px"; if (canWrite()) row.appendChild(save);
    lh.appendChild(row); list.appendChild(lh); list.appendChild(el("div", "nt-items")); root.appendChild(list);
    root.appendChild(el("section", "nt-ed"));
    v.appendChild(root);
    var items = root.querySelector(".nt-items"); items.appendChild(el("div", "nt-empty", "Đang mở ghi chú…"));
    paintSideSafe(); emptyEditor();
    load(false).then(function () { paint(); if (ui.cur && st.notes[ui.cur]) openNote(ui.cur); else emptyEditor(); if (ui.q) ensureSearch(); pendingClip(); offPrefetch(false); }, function (e) {
      items.textContent = ""; items.appendChild(el("div", "nt-empty", e && e.status === 403 ? "Tài khoản này chưa được xem ghi chú ở không gian này." : "Chưa mở được ghi chú. Kiểm tra mạng rồi tải lại trang."));
    });
  }
  function paintSideSafe() { try { paintSide(); } catch (e) { } }
  setInterval(function () {
    if (!root || !root.isConnected || D.hidden || ui.dirty || ui.saving) return;
    load(false).then(function (changed) { if (!changed) return; paint(); if (E && st.notes[E.id] && st.notes[E.id].v !== ui.base && !ui.dirty) { var id = E.id; delete st.bodies[id]; openNote(id); } }, function () { });
  }, 30000);
  setInterval(remindTick, 30000);
  window.addEventListener("beforeunload", function (e) { if (ui.dirty || ui.saving) { flush(); e.preventDefault(); e.returnValue = ""; } });
  D.addEventListener("visibilitychange", function () { if (D.hidden) flush(); });
  // khi rời màn hình Ghi chú thì lưu ngay
  new MutationObserver(function () { if (root && !root.isConnected && (ui.dirty || ui.saving)) flush(); }).observe(D.documentElement, { childList: true, subtree: true });
  S.ready().then(function () { if (window.TN_TID) load(false).then(function () { remindTick(); offPrefetch(false); }, function () { }); });
  /* dùng khi mất mạng: giữ sẵn trên máy bản đã khóa của mọi ghi chú và ảnh (phần giữ và gửi lại nằm ở shim.js) */
  function offPrefetch(force) {
    if (!S.offOn || !S.offOn()) return;
    (force ? load(true).then(loadAll).then(function () { // lần đầu bật: lấy lại bản đã khóa của mọi ghi chú để máy này giữ
      var ids = Object.keys(st.notes), grp = []; for (var i = 0; i < ids.length; i += 20) grp.push(ids.slice(i, i + 20));
      return grp.reduce(function (p, g) { return p.then(function () { return api("/notes/body?ids=" + g.join(",")).catch(function () { }); }); }, Promise.resolve());
    }) : loadAll()).then(function () {
      var k = "tn_offpf:" + tid(), last = 0; try { last = Number(localStorage.getItem(k)) || 0; } catch (e) { }
      if (!force && Date.now() - last < 864e5) return;
      var jobs = [];
      Object.keys(st.bodies).forEach(function (id) { var t = D.createElement("template"); t.innerHTML = st.bodies[id].h || ""; t.content.querySelectorAll("img[data-f]").forEach(function (i) { jobs.push([id, i.getAttribute("data-f")]); }); });
      return jobs.reduce(function (p, x) { return p.then(function () { return getBytes(x[0], x[1]).catch(function () { }); }); }, Promise.resolve())
        .then(function () { try { localStorage.setItem(k, String(Date.now())); } catch (e) { } });
    }).catch(function () { });
  }
  window.addEventListener("tn-off-on", function () { offPrefetch(true); });
  window.addEventListener("tn-off-synced", function (e) { // đã gửi xong thay đổi lúc mất mạng: đổi số phiên bản tạm sang số thật
    var d = e.detail || {}, vm = d.vmap || {};
    if (vm[ui.base]) ui.base = vm[ui.base];
    Object.keys(st.notes).forEach(function (id) { var n = st.notes[id]; if (vm[n.v]) { if (st.bodies[id] && st.bodies[id].v === n.v) st.bodies[id].v = vm[n.v]; n.v = vm[n.v]; } });
    (d.drive || []).forEach(function (x) { driveGone(x.drive, x.id); });
    if (root && root.isConnected && !ui.dirty && !ui.saving) load(false).then(function (c) { if (c) paint(); }, function () { });
  });

  window.tnNotes = { alive: function () { return !!(root && root.isConnected); }, mount: mount, query: function (q) { ui.q = String(q || "").trim(); ui.filter = { k: "all" }; }, _t: { openNote: openNote, runImport: runImport, askClaude: askClaude, ocrNote: ocrNote, findText: findText, ocrSimd: ocrSimd, OCR: OCR, clipCode: clipCode, pendingClip: pendingClip, upFile: upFile, getBytes: getBytes, driveGone: driveGone, GD: GD, clean: clean, toMd: toMd, mdToHtml: mdToHtml, md5: md5, parseQ: parseQ, enmlToHtml: enmlToHtml, stats: stats, st: st } };
})();
