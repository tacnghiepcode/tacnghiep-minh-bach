/* Bộ tính đánh giá, xếp loại (thuần tính toán, không đọc/ghi dữ liệu).
   Công thức, ngưỡng và căn cứ lấy theo tài liệu thẩm định người dùng cung cấp, CHƯA đối chiếu văn bản gốc.
   Mọi ngưỡng nằm trong PRESETS để sửa mà không phải đổi mã tính. */
(function (root) {
  "use strict";
  var R2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };
  var num = function (x, d) { var n = (x === "" || x === null || x === undefined) ? NaN : Number(x); return isFinite(n) ? n : (d === undefined ? 0 : d); };
  var clamp = function (x, lo, hi) { return Math.min(hi, Math.max(lo, x)); };

  var RANK = { XS: "Hoàn thành xuất sắc nhiệm vụ", TOT: "Hoàn thành tốt nhiệm vụ", HT: "Hoàn thành nhiệm vụ", KHT: "Không hoàn thành nhiệm vụ", NONE: "Không xếp loại" };
  var ORDER = [RANK.KHT, RANK.HT, RANK.TOT, RANK.XS];

  var PRESETS = {
    nd335: { id: "nd335", name: "Công chức (NĐ 335/2025/NĐ-CP)", track: "employment", mode: "score",
      generalMax: 30, taskMax: 70, thresholds: [[90, RANK.XS], [70, RANK.TOT], [50, RANK.HT]], leaderRubric: [50, 100] },
    nd233: { id: "nd233", name: "Viên chức (NĐ 233/2026/NĐ-CP)", track: "employment", mode: "score",
      generalMax: 30, taskMax: 70, thresholds: [[90, RANK.XS], [70, RANK.TOT], [50, RANK.HT]], leaderRubric: [50, 100], bonusAllowed: true },
    qd366: { id: "qd366", name: "Đảng viên kỳ 2026 (QĐ 366-QĐ/TW)", track: "party", mode: "score",
      generalMax: 30, taskMax: 70, thresholds: [[90, RANK.XS], [70, RANK.TOT], [50, RANK.HT]], noQuarterSum: true },
    qd227: { id: "qd227", name: "Đảng viên từ 2027 (QĐ 227-QĐ/TW)", track: "party", mode: "filter",
      taskMax: 100, thresholds: [[90, RANK.XS], [80, RANK.TOT], [60, RANK.HT]],
      // Đã đối chiếu (theo bài tóm tắt QĐ 227, 12/12/2026): mức xuất sắc cần tiêu chí chung đạt 100% (Điều 10.1.1), từ 90 điểm, 100% mục tiêu trọng tâm,
      // từ 30% nhiệm vụ vượt mục tiêu, có giải pháp đột phá (Điều 11.2.1); một quý không hoàn thành thì không đề xuất xuất sắc (Điều 15.5).
      // Chưa đối chiếu: ngưỡng 80/60 và mức trần của các mức 90%, 60% trong bộ lọc tiêu chí chung (giả định để cấu hình).
      generalFilter: [["100", "Đạt 100%", RANK.XS], ["90", "Từ 90% đến dưới 100%", RANK.TOT], ["60", "Từ 60% đến dưới 90%", RANK.HT], ["0", "Dưới 60%", RANK.KHT]],
      excellence: { focusAll: true, minExceedPct: 30, breakthrough: true } }
  };

  /* Chỉ số a (khối lượng), b (chất lượng), c (tiến độ) từ danh sách sản phẩm.
     Mỗi sản phẩm: H hệ số quy đổi, A khối lượng giao (>0), q khối lượng hoàn thành (>=0, được lẻ),
     e số lần sai sót chất lượng, l số lần chậm tiến độ không có lý do khách quan. */
  function indices(items, opt) {
    opt = opt || {};
    var scope = opt.penaltyScope === "per_catalog_group" ? "per_catalog_group" : "per_item";
    var cap = opt.capSubIndexAt100 !== false;
    var capItem = opt.capItemVolume !== false; // mặc định: làm vượt ở sản phẩm này không bù cho sản phẩm khác
    var g = 0, ht = 0, cl = 0, td = 0, used = 0;
    (items || []).forEach(function (it) {
      var H = num(it.H, 1), A = num(it.A), q = Math.max(0, num(it.q)); if (capItem) q = Math.min(q, A);
      var e = Math.max(0, num(it.e)), l = Math.max(0, num(it.l));
      if (!(A > 0) || !(H > 0)) return;
      used++;
      var Ug = H * A, Uh = H * q, B = scope === "per_item" ? H * 1.0 : Uh;
      g += Ug; ht += Uh;
      cl += Math.max(0, Uh - 0.25 * e * B);
      td += Math.max(0, Uh - 0.25 * l * B);
    });
    if (!used) return null;
    var f = function (x) { var v = x / g * 100; return cap ? Math.min(100, v) : v; };
    return { a: f(ht), b: f(cl), c: f(td), units: g, scope: scope };
  }

  /* KPI: chuyên viên (a+b+c)/3; lãnh đạo, quản lý (a+b+c+d+đ+e)/6 với d, đ, e chỉ nhận 50 hoặc 100. */
  function kpi(ix, leader) {
    if (!ix) return null;
    var parts = [num(ix.a), num(ix.b), num(ix.c)];
    if (leader) {
      ["d", "dd", "e"].forEach(function (k) {
        var v = num(leader[k], 100);
        if (v !== 50 && v !== 100) throw new Error("Tiêu chí " + (k === "dd" ? "đ" : k) + " chỉ nhận 50 hoặc 100");
        parts.push(v);
      });
    }
    return parts.reduce(function (s, x) { return s + x; }, 0) / parts.length;
  }

  function rankOf(score, thresholds) {
    for (var i = 0; i < thresholds.length; i++) if (score >= thresholds[i][0]) return thresholds[i][1];
    return RANK.KHT;
  }
  function lower(a, b) { return ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b; }

  /* Đánh giá một người theo một cấu hình.
     input: { general (0..30, cho mode score) | generalFilter ("100"|"90"|"60"|"0", cho mode filter),
              kpi (0..100) hoặc items + penaltyScope (+ leader {d,dd,e}),
              taskScore (0..100, cho mode filter; mặc định lấy kpi),
              disciplined (bị kỷ luật trong kỳ), monthsWorked, socialLeave (nghỉ ốm, thai sản theo BHXH),
              focusAll, exceedPct, breakthrough, quarterFail, twoQuartersFail, rankCap (trần xếp loại do kết quả tổ chức) } */
  function evaluate(presetId, input) {
    var p = PRESETS[presetId]; if (!p) throw new Error("Không có cấu hình " + presetId);
    input = input || {};
    var notes = [], out = { preset: p.id, presetName: p.name, notes: notes };
    if (input.monthsWorked !== undefined && input.monthsWorked !== "" && num(input.monthsWorked, 12) < 6 && !input.socialLeave) {
      out.score = null; out.rank = RANK.NONE;
      notes.push("Thời gian công tác trong kỳ dưới 6 tháng nên không xếp loại (trừ nghỉ ốm, thai sản theo chế độ bảo hiểm xã hội).");
      return out;
    }
    var k = input.kpi !== undefined && input.kpi !== "" ? num(input.kpi) : null;
    if (k === null && input.items) {
      var ix = indices(input.items, input);
      if (ix) { out.indices = { a: R2(ix.a), b: R2(ix.b), c: R2(ix.c), units: R2(ix.units), scope: ix.scope }; k = kpi(ix, input.leader); }
    }
    if (k === null && p.mode === "filter" && input.taskScore !== undefined && input.taskScore !== "") k = num(input.taskScore);
    if (k === null) throw new Error(p.mode === "filter" ? "Thiếu điểm nhiệm vụ" : "Thiếu tỷ lệ KPI hoặc danh sách sản phẩm");
    k = clamp(k, 0, 100); out.kpi = R2(k);
    var rank;
    if (p.mode === "score") {
      var g = clamp(num(input.general), 0, p.generalMax);
      out.general = R2(g); out.task = R2(Math.min(p.taskMax, k / 100 * p.taskMax));
      out.score = R2(g + Math.min(p.taskMax, k / 100 * p.taskMax));
      rank = rankOf(out.score, p.thresholds);
      if (p.noQuarterSum) notes.push("Kết quả các quý chỉ là căn cứ tham khảo, không cộng dồn cơ học.");
    } else {
      var t = clamp(input.taskScore !== undefined && input.taskScore !== "" ? num(input.taskScore) : k, 0, p.taskMax);
      out.score = R2(t); rank = rankOf(t, p.thresholds);
      var gf = p.generalFilter.filter(function (x) { return x[0] === String(input.generalFilter === undefined ? "100" : input.generalFilter); })[0] || p.generalFilter[0];
      out.generalFilter = gf[1];
      if (lower(rank, gf[2]) !== rank) { rank = gf[2]; notes.push("Bộ lọc tiêu chí chung (" + gf[1] + ") giới hạn mức xếp loại."); }
      if (rank === RANK.XS) {
        var ex = p.excellence, miss = [];
        if (ex.focusAll && !input.focusAll) miss.push("chưa hoàn thành 100% mục tiêu trọng tâm");
        if (num(input.exceedPct) < ex.minExceedPct) miss.push("vượt mục tiêu dưới " + ex.minExceedPct + "%");
        if (ex.breakthrough && !input.breakthrough) miss.push("chưa có giải pháp đột phá có minh chứng");
        if (input.quarterFail) miss.push("có quý không hoàn thành nhiệm vụ");
        if (miss.length) { rank = RANK.TOT; notes.push("Chưa đủ điều kiện mức xuất sắc: " + miss.join("; ") + "."); }
      }
      if (input.twoQuartersFail) notes.push("Cảnh báo: có hai quý liên tiếp không hoàn thành nhiệm vụ.");
    }
    if (input.rankCap && ORDER.indexOf(input.rankCap) >= 0 && lower(rank, input.rankCap) !== rank) { rank = input.rankCap; notes.push("Bị giới hạn bởi kết quả xếp loại của tổ chức."); }
    if (input.disciplined) { rank = RANK.KHT; notes.push("Bị kỷ luật trong kỳ: xếp loại không hoàn thành nhiệm vụ."); }
    out.rank = rank;
    return out;
  }

  /* So sánh hai luồng (công chức và đảng viên) trên cùng một kết quả công việc. */
  function compare(empId, partyId, input) {
    var a = evaluate(empId, input), b = evaluate(partyId, input);
    var diverge = a.rank !== b.rank && a.rank !== RANK.NONE && b.rank !== RANK.NONE;
    return { employment: a, party: b, diverge: diverge,
      message: diverge ? "Hai luồng cho mức khác nhau: " + a.presetName + " là " + a.rank + " (" + a.score + " điểm), " + b.presetName + " là " + b.rank + " (" + b.score + " điểm)." : "" };
  }

  var K = { PRESETS: PRESETS, RANK: RANK, indices: indices, kpi: kpi, evaluate: evaluate, compare: compare, round2: R2 };
  if (typeof module !== "undefined" && module.exports) module.exports = K; else root.TNKPI = K;
})(typeof self !== "undefined" ? self : this);
