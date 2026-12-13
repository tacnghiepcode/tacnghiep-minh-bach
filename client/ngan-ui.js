/* tacnghiep.dev: màn hình "Ngăn của tôi" của tài khoản cá nhân.
   Bảng theo dõi, trường thêm cho việc, mẫu, lời nhắc lặp lại và công cụ nhỏ, chỉ của riêng chủ tài khoản.
   Trang này chỉ hiện và gửi yêu cầu; máy chủ kiểm tra lại mọi thứ và giữ các bản để khôi phục.
   Dùng các hàm chung của màn hình làm việc qua window.tnShell lúc chạy. */
(function () {
  "use strict";
  var S = { cfg: null, vers: [], rows: {}, bytes: 0, lim: null, err: "", started: false, tab: "bang", bang: "", dong: null, dongFor: "", xoa: false, occ: null };
  var KIEU = [["chu", "Chữ"], ["so", "Số"], ["ngay", "Ngày"], ["chon", "Chọn một trong danh sách"], ["dung_sai", "Có / không"]];
  var KT = { chu: "chữ", so: "số", ngay: "ngày", chon: "chọn một", dung_sai: "có/không" };
  var AD = [["ca_hai", "Việc và lịch"], ["viec", "Chỉ việc"], ["lich", "Chỉ lịch"]];
  var LOAI = [["viec", "Việc"], ["lich", "Lịch"], ["ghi_chu", "Ghi chú"]];
  var LAP = [["mot_lan", "Một lần"], ["ngay", "Hằng ngày"], ["tuan", "Hằng tuần"], ["thang", "Hằng tháng"], ["nam", "Hằng năm"]];
  var THU = [[2, "Thứ Hai"], [3, "Thứ Ba"], [4, "Thứ Tư"], [5, "Thứ Năm"], [6, "Thứ Sáu"], [7, "Thứ Bảy"], [8, "Chủ nhật"]];
  var TABS = [["bang", "Bảng"], ["truong", "Trường thêm"], ["mau", "Mẫu"], ["nhac", "Nhắc lặp lại"], ["cc", "Công cụ"], ["ls", "Lịch sử"]];

  function on() { return window.TN_KIND === "personal" && window.TN_ROLE === "owner" && !!window.tnApi; }
  function api(p, b) { return window.tnApi("/ngan" + p, b === undefined ? {} : b); }
  function vis(a) { return (a || []).filter(function (x) { return !x.an; }); }
  function hid(a) { return (a || []).filter(function (x) { return x.an; }); }
  function byId(a, id) { return (a || []).filter(function (x) { return x.id === id; })[0] || null; }
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim(); }
  function findRef(a, r) { r = String(r == null ? "" : r).trim(); return byId(a, r) || (a || []).filter(function (x) { return !x.an && fold(x.ten) === fold(r); })[0] || null; }
  function label(list, k) { var x = list.filter(function (y) { return y[0] === k; })[0]; return x ? x[1] : k; }
  /* các hàm chung của màn hình làm việc, do app-shell.htm đưa ra qua window.tnShell */
  function H() { return window.tnShell || {}; }
  function el(t, c, x) { return H().el(t, c, x); }
  function toast(a, b) { if (H().toast) H().toast(a, b); }
  function render() { if (H().render) H().render(); }
  function openEditor(b) { return H().openEditor(b); }
  function ymd(d) { return H().ymd(d); }
  function vn(s) { return H().vn(s); }
  function curView() { return H().getView ? H().getView() : ""; }
  function goView(v) { if (H().setView) H().setView(v); render(); }
  function ui() { if (H().softRender) H().softRender(); else render(); }
  function take(j) { if (!j) return; if (j.cfg) S.cfg = j.cfg; if (j.vers) S.vers = j.vers; if (j.rows) S.rows = j.rows; if (j.bytes != null) S.bytes = j.bytes; if (j.lim) S.lim = j.lim; }

  function load() { return api("/get").then(function (j) { take(j); S.err = ""; }).catch(function (e) { S.err = e.message || "lỗi"; }); }
  function occ() { if (!S.cfg || S.cfg.off) { S.occ = []; return Promise.resolve(); } return api("/occ", { from: ymd(new Date()), days: 8 }).then(function (j) { S.occ = j.occ || []; }).catch(function () { S.occ = []; }); }
  function ensure() {
    if (S.started || !on()) return;
    S.started = true;
    load().then(occ).then(function () { if (curView() === "today" || curView() === "ngan") ui(); });
  }
  function apply(ops, note) {
    return api("/apply", { ops: ops, note: note }).then(function (j) {
      take(j); S.dongFor = "";
      if (j.errs && j.errs.length) toast("Có phần chưa lưu", j.errs.join(" "));
      return occ().then(function () { return j; });
    });
  }
  function act(ops, okMsg) { apply(ops).then(function () { if (okMsg) toast(okMsg); render(); }).catch(function (e) { toast("Chưa lưu được", e.message); }); }

  /* ---------- ô nhập theo kiểu của trường hoặc cột ---------- */
  function inp(f, v) {
    var n;
    if (f.kieu === "chon" || f.kieu === "dung_sai") {
      n = el("select");
      var opts = [["", "(để trống)"]].concat(f.kieu === "chon" ? (f.lc || []).map(function (x) { return [x, x]; }) : [["co", "Có"], ["khong", "Không"]]);
      opts.forEach(function (o) { var p = el("option", null, o[1]); p.value = o[0]; n.appendChild(p); });
      n.value = f.kieu === "dung_sai" ? (v === true ? "co" : v === false ? "khong" : "") : (v == null ? "" : String(v));
    } else {
      n = el("input");
      if (f.kieu === "ngay") n.type = "date";
      if (f.kieu === "so") n.inputMode = "decimal";
      n.value = v == null ? "" : String(v);
      if (f.kieu === "chu") n.maxLength = 1000;
      if (f.goi_y) n.placeholder = f.goi_y;
    }
    n.getV = function () { var s = n.value; if (f.kieu === "dung_sai") return s === "co" ? true : s === "khong" ? false : ""; return String(s).trim(); };
    return n;
  }
  function show(f, v) {
    if (v === null || v === undefined || v === "") return "";
    if (f.kieu === "dung_sai") return v ? "Có" : "Không";
    if (f.kieu === "ngay") return vn(String(v));
    if (f.kieu === "so" && typeof v === "number") return v.toLocaleString("vi-VN");
    return String(v);
  }
  function num(f, v) { // số gõ kiểu Việt Nam: 1.500.000 hoặc 2,5
    if (f.kieu !== "so" || v === "") return v;
    var n = Number(String(v).replace(/\s/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
    if (!isFinite(n)) throw new Error("\"" + f.ten + "\" cần một số.");
    return n;
  }

  /* ---------- hộp soạn ---------- */
  function modal(title, build, save, saveLabel) {
    var ov = el("div", "ov"), md = el("div", "modal"); ov.appendChild(md);
    md.setAttribute("role", "dialog"); md.setAttribute("aria-label", title);
    function close() { ov.remove(); document.removeEventListener("keydown", esc); }
    function esc(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", esc);
    ov.addEventListener("mousedown", function (e) { if (e.target === ov) close(); });
    md.appendChild(el("h3", null, title));
    var mb = el("div", "mb"); md.appendChild(mb);
    build(mb, close);
    var wb = el("div", "warnbox"); wb.style.display = "none"; mb.appendChild(wb);
    var mf = el("div", "mf"), cn = el("button", "btn alt", "Đóng"); cn.type = "button"; cn.onclick = close;
    if (save) {
      var sv = el("button", "btn", saveLabel || "Lưu"); sv.type = "button";
      sv.onclick = function () {
        wb.style.display = "none"; var p;
        try { p = save(); } catch (e) { wb.textContent = e.message; wb.style.display = ""; return; }
        if (!p) { close(); return; }
        sv.disabled = true;
        Promise.resolve(p).then(function () { close(); render(); }, function (e) { wb.textContent = e.message || "Chưa lưu được."; wb.style.display = ""; sv.disabled = false; });
      };
      mf.appendChild(sv);
    }
    mf.appendChild(cn); md.appendChild(mf);
    document.body.appendChild(ov);
    var f = mb.querySelector("input,textarea,select"); if (f) try { f.focus(); } catch (e) { }
    return close;
  }
  function fld(mb, lab, node, full) { var w = el("div", full ? "f" : ""); w.appendChild(el("label", null, lab)); w.appendChild(node); mb.appendChild(w); return node; }
  function tx(v, ph, max) { var n = el("input"); n.value = v || ""; if (ph) n.placeholder = ph; if (max) n.maxLength = max; return n; }
  function ta(v, ph, rows) { var n = el("textarea"); n.rows = rows || 3; n.value = v || ""; if (ph) n.placeholder = ph; return n; }
  function sel(opts, v) { var n = el("select"); opts.forEach(function (o) { var p = el("option", null, o[1]); p.value = o[0]; n.appendChild(p); }); n.value = v; return n; }
  function need(v, what) { if (!String(v || "").trim()) throw new Error("Cần nhập " + what + "."); return String(v).trim(); }
  function lines(s) { return String(s || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean); }
  function list(s) { return String(s || "").split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function small(txt, fn, cls) { var b = el("button", "btn alt ng-s" + (cls ? " " + cls : ""), txt); b.type = "button"; b.onclick = fn; return b; }

  /* ---------- màn hình chính ---------- */
  function view(b) {
    if (!on()) { b.appendChild(el("div", "empty", "Ngăn của tôi chỉ có trong không gian cá nhân của chính chủ tài khoản.")); return; }
    if (!S.cfg) {
      if (!S.started) ensure();
      var w = el("div", "empty", S.err ? "Chưa mở được Ngăn của tôi: " + S.err : "Đang mở Ngăn của tôi…"); b.appendChild(w);
      if (S.err) b.appendChild(small("Thử lại", function () { S.started = false; S.err = ""; ensure(); render(); }));
      return;
    }
    var cfg = S.cfg, hc = el("section", "card ng"), hb = el("div", "body");
    hc.appendChild(el("h2", null, "Ngăn của tôi"));
    hb.appendChild(el("div", "note", "Phần riêng của tài khoản này: bảng theo dõi, trường thêm cho việc, mẫu, lời nhắc lặp lại và công cụ nhỏ. Không ai khác thấy và không đụng phần chung của phần mềm. Bạn tự thêm ở đây, hoặc nhờ Claude khi đã nối Claude ở mục Kết nối. Mỗi lần đổi được lưu thành một bản, khôi phục được ở Lịch sử."));
    var tb = el("div", "chips");
    if (cfg.off) { S.tab = "ls"; var wb = el("div", "warnbox", "Ngăn đang tạm tắt: bảng, trường thêm, mẫu, lời nhắc và công cụ không hiện trong ứng dụng, dữ liệu vẫn còn nguyên."); wb.style.marginBottom = "8px"; hb.appendChild(wb); }
    TABS.forEach(function (t) {
      if (cfg.off && t[0] !== "ls") return;
      var key = t[0] === "cc" ? "cc" : t[0], n = t[0] === "ls" ? 0 : vis(cfg[key]).length;
      var c = el("button", "chip" + (S.tab === t[0] ? " on" : ""), t[1] + (n ? " (" + n + ")" : "")); c.type = "button";
      c.onclick = function () { S.tab = t[0]; render(); }; tb.appendChild(c);
    });
    var tog = el("button", "chip", cfg.off ? "Bật lại ngăn" : "Tạm tắt ngăn"); tog.type = "button";
    tog.onclick = function () { if (!cfg.off && !confirm("Tạm tắt Ngăn của tôi? Các phần riêng sẽ ẩn khỏi ứng dụng, dữ liệu vẫn giữ nguyên.")) return; if (cfg.off) S.tab = "bang"; act([{ doi_tuong: "ngan", hanh_dong: cfg.off ? "bat" : "tat" }], cfg.off ? "Đã bật lại ngăn" : "Đã tạm tắt ngăn"); };
    tb.appendChild(tog);
    hb.appendChild(tb); hc.appendChild(hb); b.appendChild(hc);
    ({ bang: tBang, truong: tTruong, mau: tMau, nhac: tNhac, cc: tCc, ls: tLs })[S.tab](b);
  }

  /* ---------- bảng ---------- */
  function tBang(b) {
    var list = vis(S.cfg.bang), bar = el("div", "chips");
    if (!byId(list, S.bang)) { S.bang = list.length ? list[0].id : ""; S.xoa = false; }
    list.forEach(function (t) { var c = el("button", "chip" + (S.bang === t.id ? " on" : ""), t.ten + " (" + (S.rows[t.id] || 0) + ")"); c.type = "button"; c.onclick = function () { S.bang = t.id; S.xoa = false; render(); }; bar.appendChild(c); });
    var nb = el("button", "chip", "+ Bảng mới"); nb.type = "button"; nb.onclick = formBang; bar.appendChild(nb);
    b.appendChild(bar);
    if (!list.length) { b.appendChild(el("div", "card body empty", "Chưa có bảng nào. Ví dụ: sổ chi tiêu, bảng giờ làm thêm, danh sách hồ sơ đang giữ. Bấm “+ Bảng mới”, hoặc nhờ Claude tạo.")); return; }
    var t = byId(list, S.bang), cols = vis(t.cot), key = t.id + (S.xoa ? ":x" : "");
    if (S.dongFor !== key) {
      S.dongFor = key; S.dong = null;
      api("/rows", { bang: t.id, xoa: S.xoa }).then(function (j) { if (S.dongFor === key) { S.dong = j.dong || []; if (curView() === "ngan") render(); } })
        .catch(function (e) { S.dong = []; toast("Chưa mở được bảng", e.message); if (curView() === "ngan") render(); });
    }
    var c = el("section", "card"), h = el("h2", null, t.ten + (S.xoa ? ": thùng rác" : "")); c.appendChild(h);
    var body = el("div", "body");
    if (t.mo_ta) body.appendChild(el("div", "note", t.mo_ta));
    var tools = el("div", "tools");
    if (!S.xoa) { var ad = el("button", "btn", "Thêm dòng"); ad.type = "button"; ad.onclick = function () { formRow(t, null); }; tools.appendChild(ad); }
    tools.appendChild(small(S.xoa ? "Quay lại bảng" : "Thùng rác", function () { S.xoa = !S.xoa; render(); }));
    if (!S.xoa) {
      tools.appendChild(small("Cột", function () { formCols(t); }));
      tools.appendChild(small("Đổi tên", function () { formBangSua(t); }));
      tools.appendChild(small("Ẩn bảng", function () { if (confirm("Ẩn bảng \"" + t.ten + "\"? Dữ liệu vẫn giữ, hiện lại được ở Lịch sử hoặc nhờ Claude.")) act([{ doi_tuong: "bang", hanh_dong: "an", id: t.id }], "Đã ẩn bảng"); }));
    }
    body.appendChild(tools);
    if (S.dong === null) { body.appendChild(el("div", "empty", "Đang tải…")); c.appendChild(body); b.appendChild(c); return; }
    var rows = S.dong.filter(function (d) { return S.xoa ? !!d.x : !d.x; });
    if (!rows.length) body.appendChild(el("div", "empty", S.xoa ? "Thùng rác trống. Dòng đã xóa được giữ 30 ngày." : "Bảng chưa có dòng nào."));
    else {
      var tw = el("div", "tw"), tbl = el("table", "tbl ng-t"), th = el("thead"), tr = el("tr");
      cols.forEach(function (col) { tr.appendChild(el("th", null, col.ten)); }); tr.appendChild(el("th", null, ""));
      th.appendChild(tr); tbl.appendChild(th);
      var tbd = el("tbody");
      rows.slice().reverse().forEach(function (d) {
        var r = el("tr");
        cols.forEach(function (col) { var td = el("td", null, show(col, (d.c || {})[col.id])); td.setAttribute("data-l", col.ten); r.appendChild(td); });
        var ac = el("td", "ng-ac");
        if (S.xoa) ac.appendChild(small("Khôi phục", function () { rowOp("/row-undel", t, d, "Đã khôi phục dòng"); }));
        else { ac.appendChild(small("Sửa", function () { formRow(t, d); })); ac.appendChild(small("Xóa", function () { rowOp("/row-del", t, d, "Đã chuyển dòng vào thùng rác"); })); }
        r.appendChild(ac); tbd.appendChild(r);
      });
      tbl.appendChild(tbd); tw.appendChild(tbl); body.appendChild(tw);
    }
    c.appendChild(body); b.appendChild(c);
  }
  function rowOp(p, t, d, msg) { api(p, { bang: t.id, id: d.id }).then(function (j) { take(j); S.dongFor = ""; toast(msg, p === "/row-del" ? "Khôi phục được trong 30 ngày ở Thùng rác." : ""); render(); }).catch(function (e) { toast("Chưa làm được", e.message); }); }
  function formRow(t, d) {
    var N = {}, cols = vis(t.cot);
    modal(d ? "Sửa dòng: " + t.ten : "Thêm dòng: " + t.ten, function (mb) {
      cols.forEach(function (col) { N[col.id] = fld(mb, col.ten, inp(col, d ? (d.c || {})[col.id] : null), col.kieu === "chu"); });
    }, function () {
      var g = {}; cols.forEach(function (col) { g[col.id] = num(col, N[col.id].getV()); });
      if (!d && !Object.keys(g).some(function (k) { return g[k] !== ""; })) throw new Error("Dòng đang trống.");
      return api("/rows-put", { bang: t.id, dong: [d ? { id: d.id, gia_tri: g } : { gia_tri: g }], src: "tay" }).then(function (j) { take(j); S.dongFor = ""; if (j.errs && j.errs.length) toast("Có phần chưa lưu", j.errs.join(" ")); });
    });
  }
  function colRow(box, c0) { // một hàng khai báo cột: tên, kiểu, các lựa chọn
    var r = el("div", "ng-col"), n = tx(c0 && c0.ten, "Tên cột", 60), k = sel(KIEU, (c0 && c0.kieu) || "chu"), l = tx("", "Các lựa chọn, cách nhau dấu phẩy", 600);
    n.setAttribute("aria-label", "Tên cột"); k.setAttribute("aria-label", "Kiểu"); l.setAttribute("aria-label", "Các lựa chọn");
    function upd() { l.style.display = k.value === "chon" ? "" : "none"; }
    k.onchange = upd; upd();
    r.appendChild(n); r.appendChild(k); r.appendChild(l); box.appendChild(r);
    r.get = function () { var ten = n.value.trim(); if (!ten) return null; var o = { ten: ten, kieu: k.value }; if (k.value === "chon") { o.lua_chon = list(l.value); if (!o.lua_chon.length) throw new Error("Cột \"" + ten + "\" cần các lựa chọn."); } return o; };
    return r;
  }
  function formBang() {
    var ten, mt, box, R = [];
    modal("Bảng mới", function (mb) {
      ten = fld(mb, "Tên bảng", tx("", "Ví dụ: Sổ chi tiêu", 80), true);
      mt = fld(mb, "Mô tả (không bắt buộc)", tx("", "Bảng này dùng để…", 300), true);
      mb.appendChild(el("div", "grp", "Các cột"));
      box = el("div", "f ng-cols"); mb.appendChild(box);
      [{ ten: "", kieu: "ngay" }, { ten: "", kieu: "chu" }, { ten: "", kieu: "so" }].forEach(function (c) { R.push(colRow(box, c)); });
      var more = small("+ Thêm cột", function () { R.push(colRow(box, null)); }); var w = el("div", "f"); w.appendChild(more); mb.appendChild(w);
    }, function () {
      var cot = R.map(function (r) { return r.get(); }).filter(Boolean);
      if (!cot.length) throw new Error("Cần ít nhất một cột có tên.");
      return apply([{ doi_tuong: "bang", hanh_dong: "them", ten: need(ten.value, "tên bảng"), mo_ta: mt.value.trim(), cot: cot }]).then(function (j) { var d = (j.done || [])[0]; if (d && d.id) S.bang = d.id; S.tab = "bang"; });
    }, "Tạo bảng");
  }
  function formBangSua(t) {
    var ten, mt;
    modal("Đổi tên bảng", function (mb) { ten = fld(mb, "Tên bảng", tx(t.ten, "", 80), true); mt = fld(mb, "Mô tả", tx(t.mo_ta, "", 300), true); },
      function () { return apply([{ doi_tuong: "bang", hanh_dong: "sua", id: t.id, ten: need(ten.value, "tên bảng"), mo_ta: mt.value.trim() }]); });
  }
  function formCols(t) {
    var R = [], box, close;
    close = modal("Cột của bảng " + t.ten, function (mb) {
      var lst = el("div", "f");
      t.cot.forEach(function (c) {
        var r = el("div", "row ng-li" + (c.an ? " ng-off" : ""));
        r.appendChild(el("b", null, c.ten)); r.appendChild(el("span", "meta", " " + KT[c.kieu] + ((c.lc || []).length ? ": " + c.lc.join(", ") : "") + (c.an ? " (đang ẩn)" : "")));
        r.appendChild(small(c.an ? "Hiện" : "Ẩn", function () { close(); act([{ doi_tuong: "cot", hanh_dong: c.an ? "hien" : "an", bang_id: t.id, id: c.id }], c.an ? "Đã hiện cột" : "Đã ẩn cột"); }));
        lst.appendChild(r);
      });
      mb.appendChild(lst);
      mb.appendChild(el("div", "grp", "Thêm cột"));
      box = el("div", "f ng-cols"); mb.appendChild(box); R.push(colRow(box, null));
      mb.appendChild(el("div", "note f", "Kiểu của cột đã có không đổi được. Muốn đổi, hãy ẩn cột cũ và thêm cột mới; dữ liệu cũ vẫn giữ."));
    }, function () {
      var cot = R.map(function (r) { return r.get(); }).filter(Boolean);
      if (!cot.length) return null;
      return apply(cot.map(function (o) { return Object.assign({ doi_tuong: "cot", hanh_dong: "them", bang_id: t.id }, o); }));
    }, "Thêm cột");
  }

  /* ---------- trường thêm ---------- */
  function liCard(title, items, row, emptyTxt, addLabel, add) {
    var c = el("section", "card"); c.appendChild(el("h2", null, title));
    var body = el("div", "body"), tools = el("div", "tools");
    if (add) { var a = el("button", "btn", addLabel); a.type = "button"; a.onclick = add; tools.appendChild(a); body.appendChild(tools); }
    var v = vis(items), h = hid(items);
    if (!v.length) body.appendChild(el("div", "empty", emptyTxt));
    v.forEach(function (x) { body.appendChild(row(x)); });
    if (h.length) { body.appendChild(el("div", "note", "Đang ẩn:")); h.forEach(function (x) { body.appendChild(row(x)); }); }
    c.appendChild(body); return c;
  }
  function li(x, meta, btns) {
    var r = el("div", "row ng-li" + (x.an ? " ng-off" : "")), m = el("div", "ng-m");
    m.appendChild(el("b", null, x.ten)); if (meta) m.appendChild(el("div", "meta", meta)); r.appendChild(m);
    var a = el("div", "ng-ac"); btns.forEach(function (b) { if (b) a.appendChild(b); }); r.appendChild(a); return r;
  }
  function hideBtn(dt, x) { return small(x.an ? "Hiện lại" : "Ẩn", function () { act([{ doi_tuong: dt, hanh_dong: x.an ? "hien" : "an", id: x.id }], x.an ? "Đã hiện lại" : "Đã ẩn"); }); }
  function tTruong(b) {
    b.appendChild(liCard("Trường thêm cho việc và lịch", S.cfg.truong, function (f) {
      return li(f, KT[f.kieu] + ((f.lc || []).length ? " (" + f.lc.join(", ") + ")" : "") + " · " + label(AD, f.ad).toLowerCase() + (f.goi_y ? " · gợi ý: " + f.goi_y : ""),
        [f.an ? null : small("Sửa", function () { formTruong(f); }), hideBtn("truong", f)]);
    }, "Chưa có trường thêm. Ví dụ: “Số giờ”, “Khách hàng”, “Đã báo cáo”. Trường thêm hiện trong hộp soạn việc, và Claude điền được khi thêm việc cho bạn.", "Trường mới", function () { formTruong(null); }));
  }
  function formTruong(f) {
    var ten, kieu, lc, ad, gy;
    modal(f ? "Sửa trường: " + f.ten : "Trường thêm mới", function (mb) {
      ten = fld(mb, "Tên trường", tx(f && f.ten, "Ví dụ: Số giờ", 60));
      kieu = fld(mb, f ? "Kiểu (không đổi được)" : "Kiểu", sel(KIEU, (f && f.kieu) || "chu")); if (f) kieu.disabled = true;
      lc = fld(mb, "Các lựa chọn, cách nhau dấu phẩy", tx(f && (f.lc || []).join(", "), "Ví dụ: Thấp, Vừa, Cao", 600), true);
      ad = fld(mb, "Dùng cho", sel(AD, (f && f.ad) || "ca_hai"));
      gy = fld(mb, "Gợi ý khi nhập (không bắt buộc)", tx(f && f.goi_y, "", 200));
      function upd() { lc.parentNode.style.display = kieu.value === "chon" ? "" : "none"; }
      kieu.onchange = upd; upd();
    }, function () {
      var o = { doi_tuong: "truong", hanh_dong: f ? "sua" : "them", ten: need(ten.value, "tên trường"), ap_dung: ad.value, goi_y: gy.value.trim() };
      if (f) o.id = f.id; else o.kieu = kieu.value;
      if (kieu.value === "chon") o.lua_chon = list(lc.value);
      return apply([o]);
    });
  }

  /* ---------- mẫu ---------- */
  function tMau(b) {
    b.appendChild(liCard("Mẫu", S.cfg.mau, function (m) {
      var meta = label(LOAI, m.loai) + (m.han != null && m.loai !== "ghi_chu" ? " · hạn sau " + m.han + " ngày" : "") + ((m.ds || []).length ? " · " + m.ds.length + " ý cần làm" : "") + (m.tieu_de ? " · " + m.tieu_de : "");
      var u = m.an ? null : el("button", "btn ng-s", "Dùng mẫu"); if (u) { u.type = "button"; u.onclick = function () { useTpl(m); }; }
      return li(m, meta, [u, m.an ? null : small("Sửa", function () { formMau(m); }), hideBtn("mau", m)]);
    }, "Chưa có mẫu. Ví dụ: mẫu “Họp giao ban” tạo sẵn việc có danh sách ý cần chuẩn bị, hạn sau 2 ngày.", "Mẫu mới", function () { formMau(null); }));
  }
  function fieldsFor(kind) { return S.cfg && !S.cfg.off ? vis(S.cfg.truong).filter(function (f) { return f.ad === "ca_hai" || f.ad === kind; }) : []; }
  function formMau(m) {
    var ten, loai, td, nh, han, gio, nd, ds, trBox, TR = {};
    modal(m ? "Sửa mẫu: " + m.ten : "Mẫu mới", function (mb) {
      ten = fld(mb, "Tên mẫu", tx(m && m.ten, "Ví dụ: Họp giao ban", 80));
      loai = fld(mb, "Tạo ra", sel(LOAI, (m && m.loai) || "viec"));
      td = fld(mb, "Tiêu đề của việc hoặc ghi chú", tx(m && m.tieu_de, "Để trống thì dùng tên mẫu", 300), true);
      var cs = H().cats ? H().cats() : []; var cur = (m && m.nhom) || "";
      nh = fld(mb, "Nhóm việc", sel([["", "Như mặc định"]].concat(cs.concat(cur && cs.indexOf(cur) < 0 ? [cur] : []).map(function (c) { return [c, c]; })), cur));
      han = fld(mb, "Hạn sau bao nhiêu ngày", tx(m && m.han != null ? String(m.han) : "", "Ví dụ: 2", 4)); han.inputMode = "numeric";
      gio = fld(mb, "Giờ (nếu có)", tx(m && m.gio, "", 5)); gio.type = "time";
      nd = fld(mb, "Nội dung, ghi chú sẵn", ta(m && m.noi_dung, "", 3), true);
      ds = fld(mb, "Danh sách ý cần làm, mỗi dòng một ý", ta(m && (m.ds || []).join("\n"), "Chuẩn bị số liệu\nGửi giấy mời", 4), true);
      trBox = el("div", "f ng-tr"); mb.appendChild(trBox);
      function upd() {
        var g = loai.value === "ghi_chu";
        [nh, han, gio].forEach(function (n) { n.parentNode.style.display = g ? "none" : ""; });
        trBox.textContent = ""; TR = {};
        var fs = g ? [] : fieldsFor(loai.value === "lich" ? "lich" : "viec");
        if (fs.length) { trBox.appendChild(el("label", null, "Điền sẵn trường thêm")); var gr = el("div", "ng-grid"); trBox.appendChild(gr); fs.forEach(function (f) { var w = el("div"); w.appendChild(el("label", null, f.ten)); TR[f.id] = inp(f, m && m.tr ? m.tr[f.id] : null); w.appendChild(TR[f.id]); gr.appendChild(w); }); }
      }
      loai.onchange = upd; upd();
    }, function () {
      var o = { doi_tuong: "mau", hanh_dong: m ? "sua" : "them", ten: need(ten.value, "tên mẫu"), loai: loai.value, tieu_de: td.value.trim(), noi_dung: nd.value, danh_sach: lines(ds.value) };
      if (m) o.id = m.id;
      if (loai.value !== "ghi_chu") {
        o.nhom = nh.value.trim(); o.gio = gio.value;
        if (han.value.trim()) { var n = Number(han.value.trim()); if (!(n >= 0 && n <= 3650 && Math.floor(n) === n)) throw new Error("Hạn là số ngày từ 0 đến 3650."); o.han_sau_ngay = n; }
        var tr = {}, fs = fieldsFor(loai.value === "lich" ? "lich" : "viec");
        fs.forEach(function (f) { var v = num(f, TR[f.id].getV()); if (v !== "") tr[f.id] = v; });
        if (fs.length) o.truong_rieng = tr;
      }
      return apply([o]);
    });
  }
  function useTpl(m) {
    if (m.loai === "ghi_chu") {
      api("/dung-mau", { id: m.id }).then(function () { toast("Đã tạo ghi chú theo mẫu", m.tieu_de || m.ten); goView("notes"); })
        .catch(function (e) { toast("Chưa tạo được ghi chú", e.message); });
      return;
    }
    var d = new Date(); d.setDate(d.getDate() + (m.han == null ? 7 : m.han));
    var note = [m.noi_dung].concat((m.ds || []).map(function (x) { return "☐ " + x; })).filter(Boolean).join("\n");
    var o = { kind: m.loai === "lich" ? "ct" : "nv", title: m.tieu_de || m.ten, date: ymd(d), time: m.gio || "", note: note, x: Object.assign({}, m.tr || {}), status: "todo", rems: [1440, 60] };
    if (m.nhom) o.cat = m.nhom;
    openEditor(o);
  }

  /* ---------- nhắc lặp lại ---------- */
  function rule(n) {
    var t = label(LAP, n.lap);
    if (n.lap === "tuan") t += " vào " + (n.thu || []).map(function (d) { return label(THU, d).toLowerCase(); }).join(", ");
    else if (n.lap === "thang") t += " ngày " + n.ntt;
    else if (n.lap === "nam") t += " ngày " + vn(n.ngay).slice(0, 5);
    else if (n.lap === "mot_lan") t += " ngày " + vn(n.ngay);
    if (n.gio) t += " lúc " + n.gio;
    if (n.den) t += ", đến " + vn(n.den);
    return t;
  }
  function tNhac(b) {
    b.appendChild(liCard("Nhắc lặp lại", S.cfg.nhac, function (n) {
      return li(n, rule(n) + (n.noi_dung ? " · " + n.noi_dung : ""), [n.an ? null : small("Sửa", function () { formNhac(n); }), hideBtn("nhac", n)]);
    }, "Chưa có lời nhắc. Ví dụ: “Nộp báo cáo tuần” mỗi thứ Sáu lúc 15:00, hay “Đóng tiền điện” ngày 20 hằng tháng. Lời nhắc hiện ở màn hình Hôm nay 7 ngày trước khi đến.", "Lời nhắc mới", function () { formNhac(null); }));
  }
  function formNhac(n) {
    var ten, nd, lap, ngay, gio, thuBox, TH = {}, ntt, den;
    modal(n ? "Sửa lời nhắc" : "Lời nhắc mới", function (mb) {
      ten = fld(mb, "Nhắc việc gì", tx(n && n.ten, "Ví dụ: Nộp báo cáo tuần", 120), true);
      lap = fld(mb, "Lặp lại", sel(LAP, (n && n.lap) || "tuan"));
      gio = fld(mb, "Giờ (nếu có)", tx(n && n.gio, "", 5)); gio.type = "time";
      ngay = fld(mb, "Ngày", tx(n && n.ngay, "", 10)); ngay.type = "date";
      ntt = fld(mb, "Ngày trong tháng (1 đến 31)", tx(n && n.ntt ? String(n.ntt) : "", "Ví dụ: 20", 2)); ntt.inputMode = "numeric";
      thuBox = el("div", "f rm"); thuBox.appendChild(el("label", null, "Vào các ngày:"));
      THU.forEach(function (d) { var l = el("label"), c = el("input"); c.type = "checkbox"; c.checked = !!(n && (n.thu || []).indexOf(d[0]) >= 0); TH[d[0]] = c; l.appendChild(c); l.appendChild(document.createTextNode(d[1])); thuBox.appendChild(l); });
      mb.appendChild(thuBox);
      den = fld(mb, "Dừng nhắc sau ngày (không bắt buộc)", tx(n && n.den, "", 10)); den.type = "date";
      nd = fld(mb, "Ghi chú kèm (không bắt buộc)", ta(n && n.noi_dung, "", 2), true);
      function upd() {
        var v = lap.value;
        ngay.previousSibling.textContent = v === "mot_lan" || v === "nam" ? "Ngày" : "Bắt đầu từ (không bắt buộc)";
        ntt.parentNode.style.display = v === "thang" ? "" : "none";
        thuBox.style.display = v === "tuan" ? "" : "none";
        den.parentNode.style.display = v === "mot_lan" ? "none" : "";
      }
      lap.onchange = upd; upd();
    }, function () {
      var v = lap.value, o = { doi_tuong: "nhac", hanh_dong: n ? "sua" : "them", ten: need(ten.value, "nội dung cần nhắc"), lap: v, noi_dung: nd.value, gio: gio.value, ngay: ngay.value, den_ngay: v === "mot_lan" ? "" : den.value };
      if (n) o.id = n.id;
      if ((v === "mot_lan" || v === "nam") && !ngay.value) throw new Error("Cần chọn ngày.");
      if (v === "tuan") { o.thu = THU.map(function (d) { return d[0]; }).filter(function (d) { return TH[d].checked; }); if (!o.thu.length) throw new Error("Cần chọn ít nhất một ngày trong tuần."); }
      if (v === "thang") { var k = Number(ntt.value); if (!(k >= 1 && k <= 31 && Math.floor(k) === k)) throw new Error("Ngày trong tháng từ 1 đến 31."); o.ngay_trong_thang = k; }
      return apply([o]);
    });
  }
  function todayCard() {
    if (!on() || !S.cfg || S.cfg.off || !S.occ || !S.occ.length) return null;
    var c = el("section", "card"), body = el("div", "body"), t = ymd(new Date());
    c.appendChild(el("h2", null, "Nhắc lặp lại, 7 ngày tới"));
    S.occ.slice(0, 8).forEach(function (o) {
      var r = el("div", "row ng-li"), m = el("div", "ng-m");
      m.appendChild(el("b", null, o.ten));
      m.appendChild(el("div", "meta", (o.ngay === t ? "Hôm nay" : vn(o.ngay)) + (o.gio ? " lúc " + o.gio : "") + (o.noi_dung ? " · " + o.noi_dung : "")));
      r.appendChild(m);
      var a = el("div", "ng-ac"); a.appendChild(small("Tạo việc", function () { openEditor({ title: o.ten, date: o.ngay, time: o.gio || "", note: o.noi_dung || "", status: "todo", rems: [1440, 60] }); })); r.appendChild(a);
      body.appendChild(r);
    });
    if (S.occ.length > 8) body.appendChild(el("div", "note", "… còn " + (S.occ.length - 8) + " lần nhắc khác."));
    var go = el("a", null, "Mở Ngăn của tôi"); go.href = "#"; go.onclick = function (e) { e.preventDefault(); S.tab = "nhac"; goView("ngan"); };
    var w = el("div", "note"); w.appendChild(go); body.appendChild(w);
    c.appendChild(body); return c;
  }

  /* ---------- công cụ ---------- */
  function tCc(b) {
    var c = liCard("Công cụ nhỏ", S.cfg.cc, function (t) {
      var docs = (t.doc || []).map(function (id) { var x = byId(S.cfg.bang, id); return x ? x.ten : ""; }).filter(Boolean);
      var o = t.an ? null : el("button", "btn ng-s", "Mở"); if (o) { o.type = "button"; o.onclick = function () { openTool(t); }; }
      return li(t, (t.mo_ta || "") + (docs.length ? (t.mo_ta ? " · " : "") + "đọc bảng: " + docs.join(", ") : ""), [o, hideBtn("cong_cu", t)]);
    }, "Chưa có công cụ. Công cụ nhỏ do Claude viết khi bạn nhờ, ví dụ: “Trong Ngăn của tôi, làm công cụ tính tổng chi tiêu theo tháng từ bảng Sổ chi tiêu”.");
    c.querySelector(".body").appendChild(el("div", "note", "Công cụ chạy trong khung cách ly: không gọi mạng, không đọc được tài khoản hay dữ liệu khác, chỉ đọc các bảng bạn cho phép."));
    b.appendChild(c);
  }
  function openTool(t) {
    var f = document.createElement("iframe"), handler;
    var close = modal(t.ten, function (mb) {
      mb.style.display = "block";
      mb.appendChild(el("div", "note", "Công cụ chạy riêng, không gửi được dữ liệu ra ngoài. Đừng nhập mật khẩu vào đây."));
      f.setAttribute("sandbox", "allow-scripts allow-modals");
      f.setAttribute("referrerpolicy", "no-referrer");
      f.title = t.ten; f.className = "ng-if";
      f.src = "/ngan/cong-cu/" + encodeURIComponent(t.id) + "?t=" + encodeURIComponent(window.TN_TID || "");
      mb.appendChild(f);
    });
    handler = function (e) {
      if (!f.isConnected) { window.removeEventListener("message", handler); return; }
      if (e.source !== f.contentWindow || e.origin !== "null") return;
      var m = e.data; if (!m || m.tn !== 1 || typeof m.id !== "number") return;
      function rep(x, err) { try { f.contentWindow.postMessage(err ? { tn: 1, id: m.id, err: String(err) } : { tn: 1, id: m.id, x: x }, "*"); } catch (_) { } }
      if (m.t === "get") api("/td-get", { id: t.id }).then(function (j) { rep(j.d === undefined ? null : j.d); }, function (e2) { rep(null, e2.message); });
      else if (m.t === "set") api("/td-set", { id: t.id, d: m.x === undefined ? null : m.x }).then(function () { rep(true); }, function (e2) { rep(null, e2.message); });
      else if (m.t === "bang") {
        var bg = findRef(S.cfg.bang, m.x);
        if (!bg || (t.doc || []).indexOf(bg.id) < 0) { rep(null, "Công cụ này không được đọc bảng đó."); return; }
        api("/rows", { bang: bg.id }).then(function (j) { rep({ cot: vis(bg.cot).map(function (c) { return { id: c.id, ten: c.ten, kieu: c.kieu }; }), dong: (j.dong || []).filter(function (d) { return !d.x; }).map(function (d) { return { id: d.id, gia_tri: d.c }; }) }); }, function (e2) { rep(null, e2.message); });
      } else rep(null, "Không rõ yêu cầu.");
    };
    window.addEventListener("message", handler);
    return close;
  }

  /* ---------- lịch sử ---------- */
  function tLs(b) {
    var c = el("section", "card"), body = el("div", "body");
    c.appendChild(el("h2", null, "Lịch sử các bản"));
    var lim = S.lim || {};
    body.appendChild(el("div", "note", "Mỗi lần đổi cấu hình ngăn (bạn hoặc Claude) được lưu thành một bản; giữ " + (lim.vers || 30) + " bản gần nhất. Khôi phục một bản chỉ đổi cấu hình, không xóa dòng nào trong bảng. Đang dùng " + Math.round((S.bytes || 0) / 1000) + " KB trên " + Math.round((lim.total || 5e6) / 1e6) + " MB của ngăn."));
    var tools = el("div", "tools"), ex = el("button", "btn alt", "Tải về toàn bộ (JSON)"); ex.type = "button";
    ex.onclick = function () {
      ex.disabled = true;
      api("/export").then(function (j) {
        var a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" }));
        a.href = u; a.download = "ngan-cua-toi-" + ymd(new Date()) + ".json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      }).catch(function (e) { toast("Chưa tải được", e.message); }).then(function () { ex.disabled = false; });
    };
    tools.appendChild(ex); body.appendChild(tools);
    if (!S.vers.length) body.appendChild(el("div", "empty", "Chưa có bản nào. Bản đầu tiên được lưu khi bạn thêm bảng, trường, mẫu, lời nhắc hoặc công cụ."));
    S.vers.forEach(function (v, i) {
      var at = new Date(v.at), when = isNaN(at) ? v.at : at.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
      var who = /claude/i.test(v.by || "") ? "Claude" : "Bạn";
      var b2 = i === 0 ? el("span", "tag", "Đang dùng") : small("Khôi phục", function () { if (!confirm("Đưa ngăn về bản " + v.n + "? Bản hiện tại vẫn được giữ trong lịch sử.")) return; api("/restore", { n: v.n }).then(function (j) { take(j); S.dongFor = ""; return occ(); }).then(function () { toast("Đã khôi phục bản " + v.n); render(); }).catch(function (e) { toast("Chưa khôi phục được", e.message); }); });
      body.appendChild(li({ ten: "Bản " + v.n + " · " + when, an: false }, who + (v.note ? ": " + v.note : ""), [b2]));
    });
    c.appendChild(body); b.appendChild(c);
  }

  /* ---------- trong hộp soạn việc và danh sách ---------- */
  function editorPart(mb, i) { // thêm các ô trường riêng; trả hàm lấy giá trị (có thể báo lỗi), hoặc null
    if (!on() || !S.cfg || S.cfg.off) return null;
    var fs = fieldsFor(i.kind === "ct" ? "lich" : "viec"); if (!fs.length) return null;
    mb.appendChild(el("div", "grp", "Trường riêng"));
    var N = {};
    fs.forEach(function (f) { var w = el("div"); w.appendChild(el("label", null, f.ten)); N[f.id] = inp(f, (i.x || {})[f.id]); w.appendChild(N[f.id]); mb.appendChild(w); });
    return function () {
      var x = Object.assign({}, i.x || {});
      fs.forEach(function (f) { var v = num(f, N[f.id].getV()); if (v === "") delete x[f.id]; else x[f.id] = v; });
      return x;
    };
  }
  function xText(x) {
    if (!x || !S.cfg || S.cfg.off) return "";
    return vis(S.cfg.truong).filter(function (f) { var v = x[f.id]; return v !== undefined && v !== null && v !== ""; }).slice(0, 3).map(function (f) { return f.ten + ": " + show(f, x[f.id]); }).join(" · ");
  }

  var css = document.createElement("style");
  css.textContent = ".ng-li{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}.ng-m{flex:1 1 220px;min-width:0}.ng-ac{display:flex;gap:6px;flex-wrap:wrap}"
    + ".ng-s{padding:4px 10px;font-size:12.5px}.ng-off{opacity:.6}.ng-cols{display:flex;flex-direction:column;gap:6px}.ng-col{display:grid;grid-template-columns:1.3fr 1fr 1.5fr;gap:6px}"
    + ".ng-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}.ng-if{width:100%;height:min(70vh,640px);border:1px solid var(--line);border-radius:8px;background:#fff;display:block}"
    + ".ng-t td.ng-ac{white-space:nowrap}"
    + "@media(max-width:760px){.ng-col,.ng-grid{grid-template-columns:1fr}.ng-t thead{display:none}.ng-t,.ng-t tbody{display:block}.ng-t tr{display:block;border:1px solid var(--line);border-radius:8px;margin:0 0 8px;padding:4px 10px}"
    + ".ng-t td{display:flex;gap:10px;border:0!important;padding:4px 0}.ng-t td[data-l]:before{content:attr(data-l);color:var(--mute);flex:0 0 40%;font-size:12px}.ng-t td.ng-ac{padding-top:6px}.ng-if{height:calc(100dvh - 190px)}}";
  document.head.appendChild(css);

  window.tnNgan = { ensure: ensure, view: view, todayCard: todayCard, editorPart: editorPart, xText: xText, reload: function () { return load().then(occ); } };
})();
