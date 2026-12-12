/* Cầu nối: chạy màn hình điều hành ngoài Claude, dữ liệu lấy từ Worker (/api) */
(function () {
  var base = (window.DIEUHANH_API || "") + "/api";
  var cols = {}, listeners = {}, rev = -1, started = false, timer = null, busy = false, lastOk = 0;
  var tenant = ""; try { tenant = localStorage.getItem("tn_tenant") || ""; } catch (e) { }
  function hdr(extra) { var h = extra || {}; if (tenant) h["x-tenant"] = tenant; return h; }
  function toLogin() { location.href = "/login.html"; }
  function snap(c) {
    var docs = Object.keys(cols[c] || {}).map(function (id) { var x = cols[c][id]; return { id: id, data: function () { return JSON.parse(JSON.stringify(x.data)); }, version: x.version }; });
    return { empty: !docs.length, docs: docs, metadata: { fromCache: false } };
  }
  function fire(only) { Object.keys(listeners).forEach(function (c) { if (only && only !== c) return; (listeners[c] || []).forEach(function (l) { try { l.ok(snap(c)); } catch (e) { } }); }); }
  function banner(msg) {
    var b = document.getElementById("netbar");
    if (!msg) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "netbar"; b.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:99;background:#b3261e;color:#fff;padding:6px 12px;text-align:center;font-size:13px"; document.body.appendChild(b); }
    b.textContent = msg;
  }
  function poll(force) {
    if (busy) { if (force === true) setTimeout(function () { poll(true); }, 300); return; }
    if (force !== true && document.hidden && Date.now() - lastOk < 120000) return; // tab ẩn: hỏi máy chủ thưa hơn để tiết kiệm hạn mức miễn phí
    busy = true;
    fetch(base + "/data?rev=" + rev, { credentials: "same-origin", cache: "no-store", headers: hdr() }).then(function (r) {
      if (r.status === 401 || r.status === 403) { banner("Cần đăng nhập lại. Đang chuyển trang…"); setTimeout(toLogin, 1200); throw new Error("auth"); }
      return r.json();
    }, function (e) { // mất mạng: mở bản đã khóa giữ trên máy này (nếu đã bật)
      if (!OFF.on) throw e;
      OFF.down = true; offBanner();
      if (rev >= 0) return { same: true, off: 1 };
      return oget(okey("data")).then(function (d) { if (!d) throw e; d.off = 1; return d; });
    }).then(function (j) {
      if (!j.off && Date.now() > errUntil) banner(""); if (!j.off) { lastOk = Date.now(); if (OFF.down) { OFF.down = false; offBanner(); } }
      if (!j.off && OFF.q > 0) { offFlush(); return; } // còn thay đổi lúc mất mạng chưa gửi: gửi trước rồi mới lấy bản máy chủ
      if (j.same) return;
      if (KEY && window.TN_KIND === "personal") { var j0 = Object.assign({}, j); delete j0.off; RAW = JSON.stringify(j0); if (OFF.on && !j.off) oput(okey("data"), JSON.parse(RAW)); }
      return (KEY ? decAll(j) : Promise.resolve([])).then(function (plain) {
        rev = j.rev; cols = {};
        Object.keys(j.cols).forEach(function (c) { cols[c] = {}; j.cols[c].forEach(function (d) { if (!d.__bad) cols[c][d.id] = d; }); });
        fire();
        if (plain.length) migrate(plain);
      });
    }).catch(function (e) { if (OFF.on && OFF.down) return offBanner(); if (e.message !== "auth") banner("Mất kết nối máy chủ. Dữ liệu hiển thị có thể cũ; đang thử lại…"); })
      .then(function () { busy = false; });
  }
  function start() {
    if (started) return; started = true; keyP.then(function () { poll(); });
    timer = setInterval(poll, window.DIEUHANH_POLL_MS || 15000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) poll(); });
    window.addEventListener("online", function () { if (OFF.q > 0) offFlush(); else poll(); });
  }
  var errUntil = 0;
  function write(ops) {
    var sealed = null;
    return sealOps(ops).then(function (ops) { sealed = ops; if (OFF.on && (OFF.q > 0 || OFF.down)) return null; return fetch(base + "/write", { method: "POST", credentials: "same-origin", headers: hdr({ "content-type": "application/json" }), body: JSON.stringify({ ops: ops }) }).catch(function (e) { if (OFF.on) return null; throw e; }); })
      .then(function (r) {
        if (r === null) return offQueue("/write", { ops: sealed });
        if (r.ok) return r.json();
        return r.json().catch(function () { return {}; }).then(function (j) {
          // máy chủ từ chối (thường do chưa được cấp quyền phần này): báo rõ và tải lại dữ liệu thật để bỏ thay đổi vừa hiện trên màn hình
          var msg = (j && j.error) || ("Máy chủ không nhận thay đổi (mã " + r.status + ")");
          errUntil = Date.now() + 8000; banner(msg); rev = -1; setTimeout(function () { poll(true); }, 50);
          var e = new Error(msg); e.code = msg; e.status = r.status; throw e;
        });
      })
      .then(function (j) { poll(); return j; }, function (e) { if (e && e.sealed) { errUntil = Date.now() + 8000; banner(e.message); rev = -1; setTimeout(function () { poll(true); }, 50); } throw e; });
  }
  /* ----- mã hóa đầu cuối (chỉ không gian cá nhân, khi chính chủ đã bật): bản ghi khóa trên máy này trước khi gửi ----- */
  var KEY = null, KB = null, migrating = false, BAD = /(tuyệt mật|tối mật|độ mật|\(mật\))/i;
  /* ----- dùng khi mất mạng: chỉ không gian cá nhân đã mã hóa, và chỉ khi chính chủ bật trên máy này -----
     Máy này giữ một bản sao ĐÃ KHÓA của dữ liệu (đúng như bản máy chủ giữ) trong bộ nhớ của trình duyệt, nên mất mạng vẫn mở được bằng mật khẩu dữ liệu.
     Thay đổi lúc mất mạng được khóa rồi xếp hàng trên máy này, có mạng lại thì tự gửi theo đúng thứ tự. Thoát tài khoản hoặc tắt chức năng thì xóa sạch bản sao. */
  var OFF = { on: false, down: false, q: 0, busy: false, vmap: {}, seq: 0 }, RAW = null;
  function offIdb() { return new Promise(function (ok, no) { if (!window.indexedDB) return no(new Error("no idb")); var r = indexedDB.open("tn-off", 1); r.onupgradeneeded = function () { r.result.createObjectStore("kv"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
  function offDo(mode, fn) { return offIdb().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction("kv", mode), q = fn(t.objectStore("kv")); t.oncomplete = function () { ok(q && q.result); d.close(); }; t.onerror = function () { no(t.error); d.close(); }; }); }); }
  function oget(k) { return offDo("readonly", function (s) { return s.get(k); }).catch(function () { return undefined; }); }
  function oput(k, v) { if (!OFF.on) return Promise.resolve(); return offDo("readwrite", function (s) { return s.put(v, k); }).catch(function () { }); }
  function odel(k) { return offDo("readwrite", function (s) { return s.delete(k); }).catch(function () { }); }
  function okeys(pre) { return offDo("readonly", function (s) { return s.getAllKeys(IDBKeyRange.bound(pre, pre + "\uffff")); }).catch(function () { return []; }); }
  function okey(x) { return "t:" + tid() + "|" + x; }
  function offWanted() { try { return !!tid() && localStorage.getItem("tn_off:" + tid()) === "1"; } catch (e) { return false; } }
  function offBanner() {
    if (!OFF.on) return;
    if (OFF.down) banner("Đang mất mạng: đang dùng bản lưu trên máy này." + (OFF.q ? " " + OFF.q + " thay đổi sẽ tự gửi khi có mạng lại." : " Thay đổi sẽ tự gửi khi có mạng lại."));
    else if (Date.now() > errUntil) banner("");
  }
  function offInit() { // gọi khi đã mở khóa
    OFF.on = !!KEY && window.TN_KIND === "personal" && offWanted();
    if (!OFF.on) return;
    if (!OFF.down) { if (ME) oput("me", ME); if (KB) oput(okey("key"), { kb: KB }); }
    okeys(okey("q:")).then(function (ks) { OFF.q = ks.length; offBanner(); if (OFF.q && !OFF.down) offFlush(); });
  }
  function offIdx(fn) { return oget(okey("ni")).then(function (ni) { if (!ni) return; fn(ni); return oput(okey("ni"), ni); }); }
  function offSave(path, j) { // bản đã khóa nhận từ máy chủ: giữ lại trên máy
    var u = new URL(path, "https://x");
    if (u.pathname === "/notes/index" && !j.same) return oput(okey("ni"), j);
    if (u.pathname === "/notes/body" && j.bodies) return Promise.all(Object.keys(j.bodies).map(function (id) { return oput(okey("nb:" + id), j.bodies[id]); }));
    if (u.pathname === "/notes/file" && JSON.stringify(j).length < 2600000) return oput(okey("nf:" + u.searchParams.get("n") + ":" + u.searchParams.get("fid") + (u.searchParams.has("i") ? ":" + u.searchParams.get("i") : "")), j);
  }
  function offRead(path, e) { // đọc từ bản lưu trên máy
    var u = new URL(path, "https://x");
    function miss(m) { var x = new Error(m); x.off = 1; throw x; }
    if (u.pathname === "/notes/index") return oget(okey("ni")).then(function (ni) { if (!ni) throw e; return u.searchParams.has("rev") && Number(u.searchParams.get("rev")) === ni.rev ? { rev: ni.rev, same: true } : ni; });
    if (u.pathname === "/notes/body") {
      var ids = String(u.searchParams.get("ids") || "").split(",").filter(Boolean);
      return Promise.all(ids.map(function (id) { return oget(okey("nb:" + id)); })).then(function (a) {
        var out = {}; a.forEach(function (x, i) { if (x) out[ids[i]] = x; });
        if (Object.keys(out).length < ids.length) miss("Ghi chú này chưa được lưu trên máy để mở khi mất mạng. Hãy mở lại khi có mạng.");
        return { bodies: out };
      });
    }
    if (u.pathname === "/notes/file") return oget(okey("nf:" + u.searchParams.get("n") + ":" + u.searchParams.get("fid") + (u.searchParams.has("i") ? ":" + u.searchParams.get("i") : ""))).then(function (x) { if (!x) miss("Ảnh hoặc tệp này chưa được lưu trên máy để mở khi mất mạng."); return x; });
    miss("Đang mất mạng. Phần này cần có mạng, hãy thử lại khi có mạng.");
  }
  function offQueue(path, body) { // ghi khi mất mạng: xếp hàng trên máy, trả lời như máy chủ để màn hình làm tiếp
    var Q = { "/write": 1, "/notes/put": 1, "/notes/set": 1, "/notes/file": 1, "/notes/del": 1, "/notes/fdel": 1 };
    if (!Q[path] || (path === "/notes/file" && body.x && body.x !== "g")) return Promise.reject(new Error("Đang mất mạng. Việc này cần có mạng, hãy thử lại khi có mạng."));
    var it = { p: path, b: body }, now = new Date().toISOString(), res = { ok: true, queued: true }, upd = Promise.resolve();
    if (path === "/write") upd = oget(okey("data")).then(function (d) { if (!d) return; body.ops.forEach(function (o) { var p = o.path.split("/"), c = p[0], id = p[1], L = d.cols[c] = (d.cols[c] || []).filter(function (x) { return x.id !== id; }); if (o.op !== "delete") L.push({ id: id, data: o.data, version: 0 }); }); return oput(okey("data"), d); });
    if (path === "/notes/put") {
      it.sv = -(Date.now() * 100 + (OFF.seq++ % 100)); res.v = it.sv; res.u = now;
      upd = offIdx(function (ni) { var L = ni.notes.filter(function (x) { return x.id === body.id; }), x = L[0]; if (!x) { x = { id: body.id, sb: 0, sf: 0 }; ni.notes.push(x); } x.m = body.m; x.v = it.sv; x.u = now; if (body.b !== undefined) x.sb = JSON.stringify(body.b).length; res.rev = ni.rev; res.used = ni.used; })
        .then(function () { return body.b !== undefined ? oput(okey("nb:" + body.id), { b: body.b, v: it.sv }) : oget(okey("nb:" + body.id)).then(function (x) { if (x) { x.v = it.sv; return oput(okey("nb:" + body.id), x); } }); });
    }
    if (path === "/notes/set") upd = offIdx(function (ni) { ni.set = body.s; res.rev = ni.rev; });
    if (path === "/notes/del") { res.drive = []; upd = offIdx(function (ni) { ni.notes = ni.notes.filter(function (x) { return x.id !== body.id; }); res.rev = ni.rev; res.used = ni.used; }).then(function () { return odel(okey("nb:" + body.id)); }); }
    if (path === "/notes/file") upd = oput(okey("nf:" + body.n + ":" + body.fid), body.x ? { d: body.d, x: body.x } : { d: body.d }).then(function () { return offIdx(function (ni) { res.used = ni.used; }); });
    var k = okey("q:" + ("000000000000000" + Date.now()).slice(-15) + ("000" + (OFF.seq++ % 1000)).slice(-3));
    return upd.then(function () { return oput(k, it); }).then(function () { OFF.q++; offBanner(); if (!OFF.down) setTimeout(offFlush, 50); return res; });
  }
  function offBodies(u) { // ghi chú chưa đổi so với lần trước: mở ngay bản trên máy, chỉ hỏi máy chủ phần đã đổi
    var ids = String(u.searchParams.get("ids") || "").split(",").filter(Boolean);
    return oget(okey("ni")).then(function (ni) {
      var vv = {}; (ni && ni.notes || []).forEach(function (x) { vv[x.id] = x.v; });
      return Promise.all(ids.map(function (id) { return oget(okey("nb:" + id)); })).then(function (a) {
        var got = {}, left = []; a.forEach(function (x, i) { if (x && vv[ids[i]] !== undefined && x.v === vv[ids[i]]) got[ids[i]] = x; else left.push(ids[i]); });
        return { got: got, left: left };
      });
    });
  }
  function offAfter(path, body, j) { // ghi thành công khi có mạng: giữ bản trên máy khớp với máy chủ
    if (path === "/notes/put") return offIdx(function (ni) { var x = ni.notes.filter(function (y) { return y.id === body.id; })[0]; if (!x) { x = { id: body.id, sb: 0, sf: 0 }; ni.notes.push(x); } x.m = body.m; x.v = j.v; x.u = j.u; ni.rev = j.rev; if (j.used !== undefined) ni.used = j.used; })
      .then(function () { return body.b !== undefined ? oput(okey("nb:" + body.id), { b: body.b, v: j.v }) : oget(okey("nb:" + body.id)).then(function (x) { if (x) { x.v = j.v; return oput(okey("nb:" + body.id), x); } }); });
    if (path === "/notes/set") return offIdx(function (ni) { ni.set = body.s; ni.rev = j.rev; });
    if (path === "/notes/del") return offIdx(function (ni) { ni.notes = ni.notes.filter(function (x) { return x.id !== body.id; }); ni.rev = j.rev; }).then(function () { return odel(okey("nb:" + body.id)); });
  }
  function rawPost(path, body) {
    return fetch(base + path, { method: "POST", credentials: "same-origin", cache: "no-store", headers: hdr({ "content-type": "application/json" }), body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ("Lỗi " + r.status)); e.status = r.status; e.j = j; throw e; } return j; }); });
  }
  function fixBase(b) { if (typeof b.base === "number" && b.base < 0) { if (OFF.vmap[b.base]) b.base = OFF.vmap[b.base]; else delete b.base; } return b; }
  function offFlush() { // có mạng lại: gửi lần lượt; mất mạng giữa chừng thì dừng, lần sau gửi tiếp
    if (OFF.busy || !OFF.on) return; OFF.busy = true;
    var sent = 0, kept = [], drive = [], fail = [];
    okeys(okey("q:")).then(function (ks) {
      return ks.sort().reduce(function (p, k) { return p.then(function (stop) {
        if (stop) return true;
        return oget(k).then(function (it) {
          if (!it) return false;
          var b = fixBase(JSON.parse(JSON.stringify(it.b)));
          var go = rawPost(it.p, b).catch(function (e) {
            if (it.p === "/notes/put" && e.status === 409 && e.j && e.j.conflict) { b.base = e.j.v; b.keep = true; kept.push(b.id); return rawPost(it.p, b); } // sửa ở cả hai nơi: lưu bản này, bản kia vào Lịch sử các bản
            throw e;
          });
          return go.then(function (j) {
            if (it.sv && j.v) OFF.vmap[it.sv] = j.v; if (j.drive && j.drive.length) drive.push({ id: b.id, drive: j.drive });
            sent++; OFF.q = Math.max(0, OFF.q - 1); return odel(k).then(function () { return false; });
          }, function (e) {
            if (!e.status) { OFF.down = true; return true; }
            fail.push(e.message); OFF.q = Math.max(0, OFF.q - 1); return odel(k).then(function () { return false; });
          });
        });
      }); }, Promise.resolve(false));
    }).then(function (stopped) {
      OFF.busy = false;
      if (stopped) return offBanner();
      OFF.down = false;
      var msg = (sent ? "Đã gửi " + sent + " thay đổi làm lúc mất mạng." : "") + (kept.length ? " Có " + kept.length + " ghi chú cũng được sửa ở nơi khác: đã lưu bản của máy này, bản kia vẫn có trong Lịch sử các bản." : "") + (fail.length ? " Máy chủ không nhận " + fail.length + " thay đổi: " + fail[0] : "");
      if (msg) { errUntil = Date.now() + 9000; banner(msg.trim()); setTimeout(function () { if (Date.now() > errUntil) banner(""); }, 9500); } else banner("");
      rev = -1; poll(true);
      try { window.dispatchEvent(new CustomEvent("tn-off-synced", { detail: { vmap: OFF.vmap, drive: drive } })); } catch (e) { }
    }, function () { OFF.busy = false; });
  }
  function offEnable(on) {
    var t = tid(); if (!t) return Promise.resolve();
    if (on) {
      try { localStorage.setItem("tn_off:" + t, "1"); } catch (e) { }
      OFF.on = !!KEY && window.TN_KIND === "personal"; if (!OFF.on) return Promise.resolve();
      return Promise.all([ME ? oput("me", ME) : null, KB ? oput(okey("key"), { kb: KB }) : null, RAW ? oput(okey("data"), JSON.parse(RAW)) : null]).then(function () {
        try { window.dispatchEvent(new Event("tn-off-on")); } catch (e) { }
        try { if (navigator.serviceWorker && location.protocol === "https:") navigator.serviceWorker.ready.then(function () { ["/app", "/e2ee.js", "/shim.js", "/notes.js", "/kpi.js", "/manifest.webmanifest", "/icon.svg"].forEach(function (f) { fetch(f, { credentials: "same-origin" }).catch(function () { }); }); }); } catch (e) { }
      });
    }
    try { localStorage.removeItem("tn_off:" + t); } catch (e) { }
    OFF.on = false; OFF.q = 0; OFF.down = false; banner("");
    return okeys("t:" + t + "|").then(function (ks) { return Promise.all(ks.map(odel).concat([odel("me")])); });
  }
  function offWipe() { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("tn_off:") === 0) localStorage.removeItem(k); }); } catch (e) { } return offDo("readwrite", function (s) { return s.clear(); }).catch(function () { }); }
  function sealOps(ops) {
    if (!KEY) return Promise.resolve(ops);
    for (var i = 0; i < ops.length; i++) if (ops[i].op !== "delete" && BAD.test(JSON.stringify(ops[i].data || ""))) return Promise.reject(Object.assign(new Error("Không lưu nội dung có dấu độ mật (Mật, Tối mật, Tuyệt mật)."), { sealed: true }));
    return Promise.all(ops.map(function (o) { return o.op === "delete" ? o : window.TNE2E.enc(KEY, o.path, o.data).then(function (e) { return { op: "set", path: o.path, data: e }; }); }));
  }
  function decAll(j) { // mở từng bản ghi; bản ghi còn dạng thường (trước khi bật mã hóa) đưa vào danh sách khóa lại
    var plain = [], jobs = [], bad = 0;
    Object.keys(j.cols).forEach(function (c) { j.cols[c].forEach(function (d) {
      if (window.TNE2E.isEnc(d.data)) jobs.push(window.TNE2E.dec(KEY, c + "/" + d.id, d.data).then(function (x) { d.data = x; }, function () { d.__bad = 1; bad++; }));
      else if (d.data) plain.push({ op: "set", path: c + "/" + d.id, data: d.data });
    }); });
    return Promise.all(jobs).then(function () { if (bad) { errUntil = Date.now() + 15000; banner(bad + " bản ghi không mở được bằng khóa hiện tại."); } return plain; });
  }
  function migrate(plain) {
    if (migrating) return; migrating = true;
    var chunks = []; for (var i = 0; i < plain.length; i += 40) chunks.push(plain.slice(i, i + 40));
    chunks.reduce(function (p, ch) { return p.then(function () { return write(ch); }); }, Promise.resolve()).catch(function () { }).then(function () { migrating = false; });
  }
  function migrateEvals() { // kết quả xếp loại cũ (dạng thường) khóa lại
    return fetch(base + "/evals", { credentials: "same-origin", cache: "no-store", headers: hdr() }).then(function (r) { return r.ok ? r.json() : { evals: [] }; }).then(function (j) {
      var pl = (j.evals || []).filter(function (x) { return x.d && !window.TNE2E.isEnc(x.d); }).slice(0, 50);
      if (!pl.length) return;
      return Promise.all(pl.map(function (x) { return window.TNE2E.enc(KEY, "evals/" + x.id, x.d).then(function (e) { return { op: "set", id: x.id, data: e }; }); }))
        .then(function (ops) { return fetch(base + "/evals", { method: "POST", credentials: "same-origin", headers: hdr({ "content-type": "application/json" }), body: JSON.stringify({ ops: ops }) }); });
    }).catch(function () { });
  }
  function ui(title) { // khung che màn hình làm việc cho đến khi mở khóa
    var ov = document.getElementById("e2ov"); if (ov) ov.remove();
    ov = document.createElement("div"); ov.id = "e2ov";
    ov.style.cssText = "position:fixed;inset:0;z-index:200;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;padding:16px;padding-bottom:max(16px,env(safe-area-inset-bottom));overflow:auto";
    var c = document.createElement("div"); c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true");
    c.style.cssText = "background:#fff;color:#1f2937;border-radius:14px;max-width:440px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.35);font:15px/1.55 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    var h = document.createElement("h2"); h.textContent = title; h.style.cssText = "margin:0 0 8px;font-size:19px"; c.appendChild(h);
    ov.appendChild(c); (document.body || document.documentElement).appendChild(ov);
    var api = {
      box: c,
      p: function (t, css) { var e = document.createElement("p"); e.textContent = t; e.style.cssText = "margin:8px 0;" + (css || ""); c.appendChild(e); return e; },
      input: function (label, type, ac) { var l = document.createElement("label"); l.style.cssText = "display:block;margin:10px 0 4px;font-weight:600;font-size:14px"; l.textContent = label; var i = document.createElement("input"); i.type = type || "password"; i.autocomplete = ac || "off"; i.style.cssText = "display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:11px 12px;font-size:16px;border:1px solid #cbd5e1;border-radius:9px"; l.appendChild(i); c.appendChild(l); return i; },
      check: function (t) { var l = document.createElement("label"); l.style.cssText = "display:flex;gap:8px;align-items:flex-start;margin:10px 0;font-size:14px"; var i = document.createElement("input"); i.type = "checkbox"; i.style.cssText = "width:20px;height:20px;flex:none;margin-top:1px"; l.appendChild(i); l.appendChild(document.createTextNode(t)); c.appendChild(l); return i; },
      btn: function (t, alt) { var b = document.createElement("button"); b.type = "button"; b.textContent = t; b.style.cssText = "min-height:46px;padding:10px 16px;margin:8px 8px 0 0;border-radius:9px;font-size:15px;cursor:pointer;" + (alt ? "background:#fff;color:#0b57d0;border:1px solid #cbd5e1" : "background:#0b57d0;color:#fff;border:0;font-weight:600"); c.appendChild(b); return b; },
      link: function (t) { var a = document.createElement("a"); a.href = "#"; a.textContent = t; a.style.cssText = "display:block;margin-top:12px;color:#0b57d0;font-size:14px"; c.appendChild(a); return a; },
      err: (function () { var e = document.createElement("div"); e.setAttribute("role", "alert"); e.style.cssText = "color:#b3261e;font-size:14px;min-height:18px;margin-top:8px"; return e; })(),
      done: function () { ov.remove(); }
    };
    return api;
  }
  function busyBtn(b, on, t) { b.disabled = on; if (on) { b.dataset.t = b.textContent; b.textContent = t || "Đang xử lý…"; } else if (b.dataset.t) b.textContent = b.dataset.t; }
  function postKey(body) {
    return fetch(base + "/key", { method: "POST", credentials: "same-origin", headers: hdr({ "content-type": "application/json" }), body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("Lỗi " + r.status)); return j; }); });
  }
  function passOk(a, b) { return a.length < 10 ? "Mật khẩu dữ liệu cần ít nhất 10 ký tự." : a !== b ? "Hai lần nhập chưa khớp." : ""; }
  function tid() { return window.TN_TID || tenant || ""; }
  function ready(key, rem) { KEY = key; if (rem) window.TNE2E.remember(tid(), key); migrateEvals(); offInit(); }
  function setupUI(done) {
    var u = ui("Bật mã hóa dữ liệu cá nhân");
    u.p("Dữ liệu trong không gian cá nhân sẽ được mã hóa ngay trên máy này trước khi gửi lên máy chủ. Máy chủ và người quản trị chỉ giữ bản đã khóa, không đọc được.");
    u.p("Đặt mật khẩu dữ liệu, khác mật khẩu Google, ít nhất 10 ký tự.", "color:#475569;font-size:14px");
    var a = u.input("Mật khẩu dữ liệu", "password", "new-password"), b = u.input("Nhập lại", "password", "new-password");
    var rem = u.check("Ghi nhớ trên thiết bị này (không dùng trên máy dùng chung)");
    var go = u.btn("Tạo khóa"); u.box.appendChild(u.err);
    go.onclick = function () {
      var e = passOk(a.value, b.value); u.err.textContent = e; if (e) return;
      busyBtn(go, true, "Đang tạo khóa…");
      window.TNE2E.create(a.value).then(function (r) {
        var v = ui("Mã khôi phục");
        v.p("Chép mã này ra giấy hoặc nơi an toàn. Quên mật khẩu dữ liệu thì dùng mã này để mở lại. Mất cả mật khẩu và mã khôi phục thì không ai lấy lại được dữ liệu, kể cả người vận hành.");
        var code = document.createElement("div"); code.textContent = r.code; code.style.cssText = "font:600 20px/1.4 ui-monospace,Consolas,monospace;letter-spacing:1px;background:#f1f5f9;border-radius:9px;padding:12px;text-align:center;user-select:all;word-break:break-all"; v.box.appendChild(code);
        var cp = v.btn("Chép mã", true); cp.onclick = function () { try { navigator.clipboard.writeText(r.code).then(function () { cp.textContent = "Đã chép"; }); } catch (e) { } };
        var got = v.check("Tôi đã cất mã khôi phục ở nơi an toàn");
        var on = v.btn("Bật mã hóa"); v.box.appendChild(v.err);
        on.onclick = function () {
          if (!got.checked) { v.err.textContent = "Đánh dấu ô xác nhận đã cất mã khôi phục."; return; }
          busyBtn(on, true, "Đang bật…");
          postKey({ kb: r.kb }).then(function () { KB = r.kb; ready(r.key, rem.checked); v.done(); done(); }, function (e) { busyBtn(on, false); v.err.textContent = e.message; });
        };
      }, function (e) { busyBtn(go, false); u.err.textContent = "Không tạo được khóa: " + e.message; });
    };
  }
  function unlockUI(done) {
    var u = ui("Mở khóa dữ liệu cá nhân");
    u.p("Nhập mật khẩu dữ liệu để mở. Dữ liệu chỉ được giải mã trên máy này.");
    var a = u.input("Mật khẩu dữ liệu", "password", "current-password"), rem = u.check("Ghi nhớ trên thiết bị này (không dùng trên máy dùng chung)");
    var go = u.btn("Mở khóa"); u.box.appendChild(u.err);
    a.addEventListener("keydown", function (e) { if (e.key === "Enter") go.click(); });
    go.onclick = function () {
      if (!a.value) return; busyBtn(go, true, "Đang mở…"); u.err.textContent = "";
      window.TNE2E.openWithPass(KB, a.value).then(function (k) { ready(k, rem.checked); u.done(); done(); }, function () { busyBtn(go, false); u.err.textContent = "Mật khẩu dữ liệu chưa đúng."; });
    };
    u.link("Quên mật khẩu? Dùng mã khôi phục").onclick = function (e) { e.preventDefault(); recoverUI(done); };
    u.link("Mất cả mật khẩu và mã khôi phục").onclick = function (e) { e.preventDefault(); resetUI(done); };
    setTimeout(function () { try { a.focus(); } catch (e) { } }, 50);
  }
  function recoverUI(done) {
    var u = ui("Mở bằng mã khôi phục");
    var c = u.input("Mã khôi phục", "text", "off"); c.style.fontFamily = "ui-monospace,Consolas,monospace";
    u.p("Đặt mật khẩu dữ liệu mới (ít nhất 10 ký tự). Mã khôi phục giữ nguyên.", "color:#475569;font-size:14px");
    var a = u.input("Mật khẩu mới", "password", "new-password"), b = u.input("Nhập lại", "password", "new-password");
    var go = u.btn("Mở và đặt mật khẩu mới"), bk = u.btn("Quay lại", true); u.box.appendChild(u.err);
    bk.onclick = function () { unlockUI(done); };
    go.onclick = function () {
      var e = passOk(a.value, b.value); u.err.textContent = e; if (e) return;
      busyBtn(go, true);
      window.TNE2E.rewrap(KB, c.value, true, a.value).then(function (nkb) {
        return postKey({ kb: nkb }).then(function () { KB = nkb; return window.TNE2E.openWithPass(nkb, a.value); });
      }).then(function (k) { ready(k, false); u.done(); done(); }, function () { busyBtn(go, false); u.err.textContent = "Mã khôi phục chưa đúng."; });
    };
  }
  function resetUI(done) {
    var u = ui("Xóa sạch và làm lại");
    u.p("Không có mật khẩu dữ liệu và mã khôi phục thì không ai mở được dữ liệu cũ, kể cả người vận hành. Anh/chị có thể xóa sạch toàn bộ dữ liệu trong không gian cá nhân để bắt đầu lại. Việc này không hoàn tác được.");
    var t = u.input("Gõ XOA HET để xác nhận", "text", "off");
    var go = u.btn("Xóa sạch dữ liệu"), bk = u.btn("Quay lại", true); go.style.background = "#b3261e"; u.box.appendChild(u.err);
    bk.onclick = function () { unlockUI(done); };
    go.onclick = function () {
      if (t.value.trim() !== "XOA HET") { u.err.textContent = "Gõ đúng XOA HET (chữ in hoa, không dấu)."; return; }
      busyBtn(go, true);
      postKey({ reset: true, confirm: "XOA HET" }).then(function () { KB = null; window.TNE2E.forget(); rev = -1; cols = {}; fire(); setupUI(done); }, function (e) { busyBtn(go, false); u.err.textContent = e.message; });
    };
  }
  function changePassUI() {
    var u = ui("Đổi mật khẩu dữ liệu");
    var o = u.input("Mật khẩu hiện tại", "password", "current-password"), a = u.input("Mật khẩu mới", "password", "new-password"), b = u.input("Nhập lại", "password", "new-password");
    var go = u.btn("Đổi mật khẩu"), bk = u.btn("Đóng", true); u.box.appendChild(u.err); bk.onclick = u.done;
    go.onclick = function () {
      var e = passOk(a.value, b.value); u.err.textContent = e; if (e) return; busyBtn(go, true);
      window.TNE2E.rewrap(KB, o.value, false, a.value).then(function (nkb) { return postKey({ kb: nkb }).then(function () { KB = nkb; }); })
        .then(function () { u.done(); }, function (e) { busyBtn(go, false); u.err.textContent = e && e.message && /Lỗi|hợp lệ/.test(e.message) ? e.message : "Mật khẩu hiện tại chưa đúng."; });
    };
  }
  window.tnChangeDataPass = function () { if (KB && KEY) changePassUI(); };
  function gate() { // chỉ không gian cá nhân: hỏi máy chủ có hộp khóa chưa, rồi bật hoặc mở khóa trước khi tải dữ liệu
    if (window.TN_KIND !== "personal") return null;
    var kp = OFF.down ? Promise.reject(new Error("off")) : fetch(base + "/key", { credentials: "same-origin", cache: "no-store", headers: hdr() }).then(function (r) { return r.ok ? r.json() : null; });
    return kp.catch(function (e) { if (!offWanted()) throw e; OFF.down = true; return oget(okey("key")).then(function (j) { if (!j) throw e; return j; }); }).then(function (j) {
      if (!j) return null;
      if (!window.TNE2E || !window.crypto || !crypto.subtle) { banner("Trình duyệt này không hỗ trợ mã hóa. Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới."); return new Promise(function () { }); }
      KB = j.kb;
      return new Promise(function (done) {
        if (!KB) return setupUI(done);
        window.TNE2E.recall(tid()).then(function (k) { return k ? window.TNE2E.verify(k, KB).catch(function () { return null; }) : null; })
          .then(function (k) { if (k) { ready(k, false); done(); } else unlockUI(done); });
      });
    });
  }
  function local(op, path, data) {
    var p = path.split("/"), c = p[0], id = p[1]; cols[c] = cols[c] || {};
    if (op === "delete") delete cols[c][id];
    else cols[c][id] = { id: id, data: JSON.parse(JSON.stringify(data)), version: ((cols[c][id] || {}).version || 0) + 1 };
    fire(c);
  }
  // Cảnh báo mềm: nội dung có dạng số CCCD, số tài khoản hoặc ký hiệu văn bản mật (-TM) thì hỏi lại trước khi lưu. Mỗi giá trị chỉ hỏi một lần trong phiên.
  var PII = [[/(?:^|[^\d])(0\d{11})(?!\d)/, "số giống số căn cước công dân (12 chữ số)"],
    [/(?:số tài khoản|tài khoản số|stk|tk số)\s*:?\s*(\d[\d .-]{5,22}\d)/i, "số tài khoản"],
    [/(\d[\w\/.\u00C0-\u1EF9]*-TM)(?![A-Za-z])/, "ký hiệu văn bản mật (-TM)"]], okd = {};
  function piiOk(data) {
    var t = JSON.stringify(data || ""), hits = [];
    PII.forEach(function (x) { var m = t.match(x[0]); if (m && !okd[m[1]]) hits.push([m[1], x[1]]); });
    if (!hits.length) return true;
    var yes = window.confirm("Nội dung sắp lưu có " + hits.map(function (h) { return h[1] + " (" + h[0] + ")"; }).join(", ") + ".\nKhông nên lưu thông tin cá nhân hoặc nội dung mật lên ứng dụng. Vẫn lưu?");
    if (yes) hits.forEach(function (h) { okd[h[0]] = 1; });
    return yes;
  }
  var db = {
    collection: function (c) { return { onSnapshot: function (ok, err) { (listeners[c] = listeners[c] || []).push({ ok: ok, err: err }); start(); if (rev >= 0) { try { ok(snap(c)); } catch (e) { } } } }; },
    doc: function (path) {
      return {
        set: function (data) { if (!piiOk(data)) return Promise.reject(Object.assign(new Error("Đã hủy lưu"), { code: "cancelled" })); local("set", path, data); return write([{ op: "set", path: path, data: data }]); },
        delete: function () { local("delete", path); return write([{ op: "delete", path: path }]); }
      };
    }
  };
  var mcp = {
    callTool: function (server, tool, input) {
      if (server === "Google Drive" && tool === "search_files") {
        var q = String((input && input.query) || ""), m = q.match(/title contains '((?:[^'\\]|\\.)*)'/) || q.match(/fullText contains '((?:[^'\\]|\\.)*)'/);
        var term = m ? m[1].replace(/\\(.)/g, "$1") : "";
        return fetch(base + "/drive?q=" + encodeURIComponent(term), { credentials: "same-origin", headers: hdr() }).then(function (r) { if (!r.ok) throw new Error("Drive " + r.status); return r.json(); });
      }
      return Promise.reject(new Error("Chức năng này (" + server + ") chưa có trên tacnghiep.dev."));
    }
  };
  var ME = null;
  var meP = fetch(base + "/me", { credentials: "same-origin", headers: hdr() }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { ME = j; return j; }, function () { return oget("me").then(function (j) { if (j) { ME = j; OFF.down = true; } return j || null; }); }); // mất mạng: dùng thông tin tài khoản đã lưu khi bật dùng khi mất mạng
  meP.then(function (me) { // thư mục văn bản Drive lấy theo tổ chức, không ghi cứng trong mã
    var t = me && me.tenants && (me.tenants.filter(function (x) { return x.tenant === tenant; })[0] || (me.tenants.length === 1 ? me.tenants[0] : null));
    window.TN_DOCS_FOLDER = (t && t.docsFolder) || "";
    window.TN_ROLE = (t && t.role) || "";
    window.TN_PERMS = (t && t.perms) || [];
    window.TN_KIND = (t && t.kind) || "";
    window.TN_NAME = t ? (t.kind === "personal" ? ((t.profile && t.profile.name) || "Không gian cá nhân") : t.name) : "";
    window.TN_MODULES = (t && t.modules) || null; // null: không giới hạn phần
    window.TN_PROFILE = (t && t.profile) || null;
    window.TN_PRESET = (t && t.preset) || null; // cách gọi riêng của tổ chức, chỉ máy chủ gửi cho thành viên
    window.TN_TID = (t && t.tenant) || "";
    try { window.dispatchEvent(new Event("tn-me")); } catch (e) {}
  });
  var keyP = meP.then(gate).catch(function () { return null; });
  // cho phần Ghi chú: khóa và mở bản ghi bằng khóa đang mở trên máy này; khóa không bao giờ lộ ra ngoài
  window.TNSEC = {
    ready: function () { return keyP; },
    on: function () { return !!KEY; },
    bad: function (s) { return BAD.test(String(s || "")); },
    seal: function (aad, obj) { return KEY ? window.TNE2E.enc(KEY, aad, obj) : Promise.resolve(obj); },
    open: function (aad, rec) { return KEY && window.TNE2E.isEnc(rec) ? window.TNE2E.dec(KEY, aad, rec) : Promise.resolve(rec); },
    sealBytes: function (aad, bytes) { return KEY ? window.TNE2E.encBytes(KEY, aad, bytes) : Promise.resolve({ raw: window.TNE2E.b64(bytes) }); },
    openBytes: function (aad, rec) { return rec && rec.raw ? Promise.resolve(window.TNE2E.ub64(rec.raw)) : window.TNE2E.decBytes(KEY, aad, rec); },
    api: function (path, body) { // gọi API của không gian đang chọn
      if (OFF.on && body !== undefined) body = fixBase(body);
      var o = { credentials: "same-origin", cache: "no-store", headers: hdr() };
      if (body !== undefined) { o.method = "POST"; o.headers["content-type"] = "application/json"; o.body = JSON.stringify(body); }
      function go() { return fetch(base + path, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ("Lỗi " + r.status)); e.status = r.status; e.j = j; throw e; } return j; }); }); }
      if (!OFF.on) return go();
      if (body === undefined) { // đọc: còn thay đổi chưa gửi thì đọc bản trên máy để không mất chỗ vừa sửa
        if (OFF.q > 0 || OFF.down) { if (!OFF.down) offFlush(); return offRead(path, new Error("Đang mất mạng")); }
        var u = new URL(path, "https://x");
        var pre = u.pathname === "/notes/body" ? offBodies(u) : Promise.resolve(null);
        return pre.then(function (have) {
          if (have && have.left.length === 0) return { bodies: have.got };
          if (have) { path = "/notes/body?ids=" + have.left.join(","); }
          return fetch(base + path, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ("Lỗi " + r.status)); e.status = r.status; e.j = j; throw e; } return j; }); })
            .then(function (j) { offSave(path, j); if (have) Object.keys(have.got).forEach(function (id) { j.bodies[id] = have.got[id]; }); return j; },
              function (e) { if (e.status) throw e; OFF.down = true; offBanner(); return offRead(u.pathname + u.search, e); });
        });
      }
      if (OFF.q > 0 || OFF.down) return offQueue(path, body);
      return go().then(function (j) { offAfter(path, body, j); return j; }, function (e) { if (e.status) throw e; OFF.down = true; return offQueue(path, body); });
    },
    offOn: function () { return OFF.on; },
    offAvail: function () { return !!KEY && window.TN_KIND === "personal"; },
    offEnable: function (on) { return offEnable(on); }
  };
  // tnCan("docs"), tnCan("evals"): tài khoản đang dùng có được sửa phần này không (máy chủ vẫn kiểm tra lại)
  window.tnCan = function (f) { return (window.TN_PERMS || []).indexOf(f) >= 0; };
  window.tnRole = function () { return meP.then(function () { return window.TN_ROLE || ""; }); };
  window.tnApi = function (path, body) { // gọi API của tổ chức đang chọn (dùng cho kết quả xếp loại)
    return keyP.then(function () {
      var ev = KEY && path === "/evals";
      var pre = ev && body && Array.isArray(body.ops) ? Promise.all(body.ops.map(function (o) {
        if (o.op === "delete") return o;
        if (BAD.test(JSON.stringify(o.data || ""))) throw new Error("Không lưu nội dung có dấu độ mật.");
        return window.TNE2E.enc(KEY, "evals/" + o.id, o.data).then(function (e) { return { op: "set", id: o.id, data: e }; });
      })).then(function (ops) { return { ops: ops }; }) : Promise.resolve(body);
      return pre.then(function (body) {
        var o = { credentials: "same-origin", cache: "no-store", headers: hdr() };
        if (body !== undefined) { o.method = "POST"; o.headers["content-type"] = "application/json"; o.body = JSON.stringify(body); }
        return fetch(base + path, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ("Lỗi " + r.status)); return j; }); });
      }).then(function (j) {
        if (!ev || !Array.isArray(j.evals)) return j;
        return Promise.all(j.evals.map(function (x) { return window.TNE2E.isEnc(x.d) ? window.TNE2E.dec(KEY, "evals/" + x.id, x.d).then(function (d) { x.d = d; return x; }, function () { return null; }) : x; }))
          .then(function (a) { j.evals = a.filter(Boolean); return j; });
      });
    });
  };
  function pill() {
    meP.then(function (me) {
      if (!me || !me.tenants) return;
      var t = me.tenants.filter(function (x) { return x.tenant === tenant; })[0] || (me.tenants.length === 1 ? me.tenants[0] : null);
      var d = document.createElement("div");
      d.style.cssText = "position:fixed;top:6px;right:8px;z-index:60;background:rgba(255,255,255,.92);border:1px solid #cfd8e3;border-radius:14px;padding:2px 10px;font-size:12px;color:#33475b;display:flex;gap:8px;align-items:center";
      var n = document.createElement("span"); n.textContent = (t ? t.name : "Chưa chọn tổ chức") + (t ? " · " + t.role : ""); d.appendChild(n);
      var personal = t && t.kind === "personal";
      var n2 = personal ? "Không gian cá nhân" : (t ? t.name : ""); if (personal) n.textContent = n2;
      (me.links || []).forEach(function (x) { var p = document.createElement("a"); p.href = x.href; p.textContent = x.label; p.style.color = "#5b3fb5"; d.appendChild(p); }); // máy chủ chỉ gửi cho đúng người
      if (t && (personal || t.role === "owner" || t.role === "admin")) { var a = document.createElement("a"); a.href = "/caidat"; a.textContent = "Cài đặt"; a.style.color = "#0b57d0"; d.appendChild(a); }
      var o = document.createElement("a"); o.href = "#"; o.textContent = "Thoát"; o.style.color = "#0b57d0";
      o.onclick = function (e) { e.preventDefault(); (window.TNE2E ? window.TNE2E.forget() : Promise.resolve()).then(offWipe).then(function () { return fetch(base + "/auth/logout", { method: "POST", credentials: "same-origin" }); }).then(function(){location.href="/"}); };
      if (personal) keyP.then(function () { if (!KB || !KEY || !window.indexedDB) return;
        var f = document.createElement("a"); f.href = "#"; f.style.color = "#0b57d0";
        function lab() { f.textContent = OFF.on ? "Dùng khi mất mạng: đang bật" : "Dùng khi mất mạng"; f.title = OFF.on ? "Bấm để tắt và xóa bản lưu trên máy này" : "Giữ một bản đã khóa trên máy này để mở được khi mất mạng"; }
        lab();
        f.onclick = function (e) { e.preventDefault();
          if (!OFF.on) { if (!confirm("Dùng khi mất mạng trên máy này?\n\nMáy này sẽ giữ một bản sao ĐÃ KHÓA của dữ liệu cá nhân, mở bằng mật khẩu dữ liệu. Thay đổi lúc mất mạng sẽ tự gửi khi có mạng lại.\n\nChỉ bật trên máy riêng của anh/chị. Thoát tài khoản sẽ xóa bản sao này.")) return; offEnable(true).then(lab); return; }
          if (!confirm(OFF.q ? "Còn " + OFF.q + " thay đổi làm lúc mất mạng chưa gửi được. Tắt bây giờ sẽ bỏ các thay đổi đó. Vẫn tắt?" : "Tắt dùng khi mất mạng và xóa bản lưu trên máy này?")) return; offEnable(false).then(lab); };
        d.insertBefore(f, o); });
      if (personal) keyP.then(function () { if (!KB) return; var k = document.createElement("a"); k.href = "#"; k.textContent = "Mật khẩu dữ liệu"; k.style.color = "#0b57d0"; k.title = "Dữ liệu cá nhân được mã hóa trên máy này. Bấm để đổi mật khẩu dữ liệu."; k.onclick = function (e) { e.preventDefault(); changePassUI(); }; d.insertBefore(k, o); });
      d.appendChild(o);
      var w = document.createElement("a"); w.href = "#"; w.textContent = "Rút lại đồng ý"; w.style.color = "#6b7a8a";
      w.onclick = function (e) { e.preventDefault(); if (!confirm("Rút lại đồng ý xử lý dữ liệu? Anh/chị sẽ không dùng được phần mềm cho đến khi xác nhận lại.")) return;
        fetch(base + "/consent", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ withdraw: true }) }).then(function () { location.href = "/login.html"; }); };
      d.appendChild(w); document.body.appendChild(d);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pill); else pill();
  try { if ("serviceWorker" in navigator && location.protocol === "https:" && /^\/app/.test(location.pathname)) navigator.serviceWorker.register("/sw.js").catch(function () { }); } catch (e) { }
  window.claude = {
    use: function (name) {
      if (name === "db") return Promise.resolve(db);
      if (name === "mcp") return Promise.resolve(mcp);
      return Promise.reject(new Error("không có " + name));
    }
  };
})();
