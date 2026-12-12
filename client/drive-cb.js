/* Tác nghiệp: nhận quyền Google Drive sau khi người dùng đồng ý, chuyển cho trang làm việc rồi tự đóng */
(function () {
  var p = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, "", location.pathname);
  var m = { tn: "drive", state: p.get("state") || "", token: p.get("access_token") || "", exp: Number(p.get("expires_in")) || 0, error: p.get("error") || "" };
  try { var bc = new BroadcastChannel("tn-drive"); bc.postMessage(m); bc.close(); } catch (e) { }
  try { if (window.opener && window.opener !== window) window.opener.postMessage(m, location.origin); } catch (e) { }
  document.getElementById("t").textContent = m.token ? "Đã cấp quyền Drive. Cửa sổ này sẽ tự đóng." : "Chưa cấp quyền Drive. Bạn có thể đóng cửa sổ này.";
  setTimeout(function () { window.close(); }, m.token ? 400 : 5000);
})();
