// Đối chiếu mã đang chạy trên tacnghiep.dev với mã trong kho này. Cần Node.js 18 trở lên, không cần cài thêm gì.
// Chạy: node verify.mjs            (đối chiếu trang thật)
//       node verify.mjs --local    (chỉ kiểm tra các tệp trong kho khớp SHA256SUMS)
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const SITE = "https://tacnghiep.dev";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const here = new URL(".", import.meta.url);
const sums = readFileSync(new URL("SHA256SUMS", here), "utf8").trim().split("\n").map((l) => { const [h, ...p] = l.split("  "); return { sha256: h, path: p.join("  ") }; });
const root = sha(sums.map((x) => x.sha256 + "  " + x.path).join("\n") + "\n");
let bad = 0;
const say = (good, msg) => { console.log((good ? "khớp     " : "KHÔNG KHỚP") + "  " + msg); if (!good) bad++; };

// 1. Tệp trong kho khớp danh sách mã băm của chính kho
for (const x of sums.filter((x) => !x.path.startsWith("ocr/"))) say(sha(readFileSync(new URL("client/" + x.path, here))) === x.sha256, "kho: client/" + x.path);
console.log("Mã băm gộp của kho: " + root);

if (!process.argv.includes("--local")) {
  // 2. Bản kê trang đang công bố
  const live = await (await fetch(SITE + "/minh-bach.json", { cache: "no-store" })).json();
  say(live.root === root, "mã băm gộp trên trang (" + live.root.slice(0, 16) + "…) so với kho");
  // 3. Từng tệp trang đang phát
  for (const x of sums) {
    const url = SITE + (x.path.startsWith("ocr/") ? "/" + x.path : "/ma-nguon/" + x.path);
    const r = await fetch(url, { cache: "no-store" });
    say(r.ok && sha(Buffer.from(await r.arrayBuffer())) === x.sha256, "trang: " + url);
  }
}
console.log(bad ? "\nCó " + bad + " chỗ không khớp. Mã đang chạy khác mã đã công bố trong kho này (hoặc kho chưa cập nhật bản mới)." : "\nTất cả khớp.");
process.exit(bad ? 1 : 0);
