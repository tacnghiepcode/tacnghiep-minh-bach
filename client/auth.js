/* tacnghiep.dev: đăng nhập bằng tên đăng nhập và mật khẩu.
   Mật khẩu không bao giờ gửi lên máy chủ. Trình duyệt dẫn xuất khóa xác thực:
   a = PBKDF2-SHA-256(mật khẩu, "tacnghiep.dev|auth|<tên đăng nhập>", 310.000 vòng, 256 bit), gửi dạng hex.
   Chính mật khẩu (không phải a) mở khóa dữ liệu mã hóa trong máy (xem e2ee.js), nên máy chủ có a cũng không mở được dữ liệu.
   Mã khôi phục 24 ký tự: máy chủ chỉ nhận rv = SHA-256("tacnghiep.dev|reset|<mã>") để kiểm khi quên mật khẩu; rv không mở được dữ liệu. */
(function () {
  "use strict";
  var te = new TextEncoder(), ITER = 310000;
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function normUser(u) { return String(u || "").trim().toLowerCase(); }
  function userOk(u) { return /^[a-z0-9][a-z0-9._-]{3,29}$/.test(u); }
  function authKey(u, pw) {
    return crypto.subtle.importKey("raw", te.encode(String(pw).normalize("NFC")), "PBKDF2", false, ["deriveBits"]).then(function (k) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: te.encode("tacnghiep.dev|auth|" + normUser(u)), iterations: ITER, hash: "SHA-256" }, k, 256);
    }).then(hex);
  }
  function normCode(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function resetProof(code) { return crypto.subtle.digest("SHA-256", te.encode("tacnghiep.dev|reset|" + normCode(code))).then(hex); }
  function passProblem(pw, pw2) { return pw.length < 10 ? "Mật khẩu cần ít nhất 10 ký tự." : pw2 !== undefined && pw !== pw2 ? "Hai lần nhập mật khẩu chưa khớp." : ""; }
  // Sau khi đăng nhập, mật khẩu được giữ tạm trong tab này (sessionStorage) để màn hình làm việc mở khóa dữ liệu, rồi xóa ngay khi dùng.
  function handOff(o) { try { o.t = Date.now(); sessionStorage.setItem("tn_pw1", JSON.stringify(o)); } catch (e) { } }
  function takeHandOff() { var o = null; try { o = JSON.parse(sessionStorage.getItem("tn_pw1") || "null"); sessionStorage.removeItem("tn_pw1"); } catch (e) { } return o; }
  if (!/^\/(app|login)/.test(location.pathname)) try { sessionStorage.removeItem("tn_pw1"); } catch (e) { } // mật khẩu tạm chỉ dùng giữa trang đăng nhập và màn hình làm việc
  window.TNAUTH = { authKey: authKey, resetProof: resetProof, normUser: normUser, userOk: userOk, passProblem: passProblem, handOff: handOff, takeHandOff: takeHandOff };
})();
