/* tacnghiep.dev: nhận nội dung trang web từ nút "Lưu vào Tác nghiệp" (dấu trang) hoặc từ nút Chia sẻ của điện thoại.
   Nội dung chỉ được giữ tạm trong trình duyệt này rồi chuyển sang màn hình Ghi chú; người dùng bấm Lưu thì mới thành ghi chú. */
(function () {
  "use strict";
  var t = document.getElementById("t");
  function say(x) { t.textContent = x; }
  function done(o) {
    var a = new Uint8Array(9); crypto.getRandomValues(a);
    var id = Array.prototype.map.call(a, function (x) { return "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]; }).join("");
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf("tn-clip:") === 0) { try { if (Date.now() - JSON.parse(localStorage.getItem(k)).at > 6e5) localStorage.removeItem(k); } catch (e) { localStorage.removeItem(k); } } }
      o.at = Date.now(); localStorage.setItem("tn-clip:" + id, JSON.stringify(o));
    } catch (e) { say("Trang quá lớn để lưu. Bạn hãy bôi đen phần cần lưu rồi bấm nút lưu lần nữa."); return; }
    location.replace("/app?clip=" + id);
  }
  var q = new URLSearchParams(location.search);
  if (q.get("title") || q.get("text") || q.get("url")) { // từ nút Chia sẻ của điện thoại
    var u = q.get("url") || "", tx = q.get("text") || "";
    if (!u) { var m = /https?:\/\/\S+/.exec(tx); if (m) u = m[0]; }
    done({ t: (q.get("title") || "").slice(0, 300), u: u.slice(0, 2000), x: tx.slice(0, 100000) }); return;
  }
  if (!window.opener) { say("Trang này nhận nội dung từ nút Lưu vào Tác nghiệp. Bạn mở trang web cần lưu rồi bấm nút đó trên thanh dấu trang."); return; }
  var ok = false;
  window.addEventListener("message", function (e) {
    if (ok || e.source !== window.opener || !e.data || e.data.tn !== "clip") return;
    ok = true; var d = e.data;
    done({ t: String(d.t || "").slice(0, 300), u: String(d.u || "").slice(0, 2000), h: String(d.h || "").slice(0, 400000), s: !!d.s });
  });
  window.opener.postMessage("tn-clip-ready", "*"); // chỉ báo đã sẵn sàng, không kèm dữ liệu
  setTimeout(function () { if (!ok) say("Chưa nhận được nội dung trang. Bạn thử bấm nút lưu lần nữa."); }, 8000);
})();
