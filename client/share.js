/* tacnghiep.dev: trang xem một ghi chú được chia sẻ riêng.
   Khóa giải mã nằm sau dấu # của đường dẫn: trình duyệt không gửi phần này về máy chủ, nên máy chủ chỉ giữ bản đã khóa. */
(function () {
  "use strict";
  var D = document, m = D.getElementById("m");
  function msg(t) { m.textContent = ""; var p = D.createElement("p"); p.className = "sh-msg"; p.textContent = t; m.appendChild(p); }
  var TAGS = { P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, DEL: 1, H1: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, PRE: 1, CODE: 1, A: 1, HR: 1,
    TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, IMG: 1, DIV: 1, SPAN: 1, MARK: 1, SUB: 1, SUP: 1 };
  var DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, SVG: 1, MATH: 1, TEMPLATE: 1, NOSCRIPT: 1, HEAD: 1, TITLE: 1, META: 1, LINK: 1, FORM: 1, INPUT: 1, BUTTON: 1, SELECT: 1, TEXTAREA: 1, AUDIO: 1, VIDEO: 1, SOURCE: 1, CANVAS: 1 };
  var CLS = { ck: 1, att: 1, hl: 1 };
  var IMG = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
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
        if (tag === "A") { var h = safeHref(n.getAttribute("href")); if (h) { e.setAttribute("href", h); e.setAttribute("rel", "noopener noreferrer nofollow"); e.setAttribute("target", "_blank"); } }
        if (tag === "IMG") { var s = n.getAttribute("src") || ""; if (!IMG.test(s)) return; e.setAttribute("src", s); var al = n.getAttribute("alt"); if (al) e.setAttribute("alt", al.slice(0, 200)); }
        if (tag === "LI") { var c = n.getAttribute("data-c"); if (c === "0" || c === "1") e.setAttribute("data-c", c); }
        if (tag === "TD" || tag === "TH") { var cs = Number(n.getAttribute("colspan")); if (cs > 1 && cs < 20) e.setAttribute("colspan", String(cs)); }
        dst.appendChild(e);
        if (tag !== "IMG" && tag !== "BR" && tag !== "HR") walk(n, e);
      });
    })(t.content, out);
    return out;
  }
  function fmt(ms) { try { return new Date(ms).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" }); } catch (e) { return ""; } }
  var sid = location.pathname.slice(3), k = location.hash.slice(1);
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(sid) || !/^[A-Za-z0-9_-]{40,46}$/.test(k)) { msg("Đường dẫn chưa đủ. Bạn hãy mở lại đúng đường dẫn đã được gửi, kể cả phần sau dấu #."); return; }
  if (!window.crypto || !crypto.subtle || !window.TNE2E) { msg("Trình duyệt này chưa mở được ghi chú đã khóa. Bạn hãy dùng bản mới của Chrome, Edge, Firefox hoặc Safari."); return; }
  var raw = TNE2E.ub64(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4));
  var exp = 0;
  fetch("/api/share/" + sid, { credentials: "omit", cache: "no-store" }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Không mở được"); return j; }); })
    .then(function (j) { exp = j.exp; return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["decrypt"]).then(function (key) { return TNE2E.dec(key, "share:" + sid, j.c); }); })
    .then(function (o) {
      m.textContent = "";
      var h = D.createElement("h1"); h.className = "sh-t"; h.textContent = String(o.t || "Không có tiêu đề").slice(0, 300); m.appendChild(h);
      var meta = D.createElement("p"); meta.className = "sh-meta"; meta.textContent = (o.at ? "Bản chụp lúc " + fmt(o.at) + ". " : "") + (exp ? "Đường dẫn hết hạn lúc " + fmt(exp) + "." : ""); m.appendChild(meta);
      var body = clean(o.h); body.className = "sh-b"; m.appendChild(body);
      var f = D.createElement("p"); f.className = "sh-foot";
      f.textContent = "Ghi chú này được mã hóa trên máy người chia sẻ và chỉ được giải mã trên máy bạn. Máy chủ của Tác nghiệp không đọc được nội dung. ";
      var a = D.createElement("a"); a.href = "/"; a.textContent = "Tác nghiệp là gì?"; f.appendChild(a); m.appendChild(f);
      D.title = String(o.t || "Ghi chú") .slice(0, 80) + " · Tác nghiệp";
    })
    .catch(function (e) { msg(/hết hạn|Không có/.test(e.message) ? "Ghi chú này không còn được chia sẻ, hoặc đường dẫn đã hết hạn." : "Không mở được ghi chú. Có thể đường dẫn bị thiếu một phần, hoặc ghi chú đã bị thu hồi."); });
})();
