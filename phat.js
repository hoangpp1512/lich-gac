/* Mục Phạt: xem án, đóng phạt, admin chỉnh thời gian. */
(function () {
  "use strict";

  var DATA = window.LICH_GAC_DATA;
  var CFG = DATA.phat || { giaNgay: 15000, giaTuan: 70000, danhSach: [] };
  var KEY = "lichgac.phat.v1";

  var list = loadList();
  var admin = false;
  var editing = null;
  var showDone = false;
  var toast = function () {};

  function loadList() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return (CFG.danhSach || []).map(copy);
  }
  function saveList() {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  }
  function copy(p) {
    return {
      id: p.id,
      ten: p.ten || "",
      batDau: p.batDau,
      tuan: +p.tuan || 0,
      ngay: +p.ngay || 0,
      lyDo: p.lyDo || ""
    };
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function parseKey(k) {
    var a = String(k || "").split("-");
    return new Date(+a[0], (+a[1] || 1) - 1, +a[2] || 1, 12);
  }
  function keyOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    x.setDate(x.getDate() + n);
    return x;
  }
  function dayDiff(a, b) {
    return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
      Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
  }
  function fmt(d) { return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12);
  }
  function money(n) {
    return String(Math.max(0, n | 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "đ";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function totalDays(p) { return Math.max(0, (+p.tuan || 0) * 7 + (+p.ngay || 0)); }
  function endOf(p) {
    var t = totalDays(p);
    var start = parseKey(p.batDau);
    return t <= 0 ? start : addDays(start, t - 1);
  }
  function remaining(p, now) {
    now = now || today();
    var t = totalDays(p);
    if (!t) return 0;
    var start = parseKey(p.batDau);
    var end = endOf(p);
    if (dayDiff(now, end) > 0) return 0;
    if (dayDiff(start, now) > 0) return t;
    return dayDiff(end, now) + 1;
  }
  function statusOf(p, now) {
    now = now || today();
    var start = parseKey(p.batDau);
    if (remaining(p, now) <= 0) return "xong";
    if (dayDiff(start, now) > 0) return "sap";
    return "dang";
  }
  function hueOf(p, now) {
    var total = totalDays(p);
    if (total <= 0) return 120;
    var left = Math.min(remaining(p, now), total);
    var done = (total - left) / total;
    return Math.round(120 * Math.max(0, Math.min(1, done)));
  }
  function durationText(tuan, ngay) {
    var parts = [];
    if (tuan) parts.push(tuan + " tuần");
    if (ngay) parts.push(ngay + " ngày");
    return parts.length ? parts.join(" ") : "0 ngày";
  }
  function splitDays(n) {
    n = Math.max(0, n);
    return { tuan: Math.floor(n / 7), ngay: n % 7 };
  }
  function amount(tuan, ngay) {
    return (+tuan || 0) * (CFG.giaTuan || 0) + (+ngay || 0) * (CFG.giaNgay || 0);
  }

  function uid() { return "p" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }

  function render() {
    var pane = document.getElementById("phatPane");
    if (!pane) return;
    var now = today();
    var active = [];
    var done = [];
    list.forEach(function (p) {
      (statusOf(p, now) === "xong" ? done : active).push(p);
    });
    active.sort(function (a, b) { return endOf(a) - endOf(b); });

    var html = '<div class="fine-head">' +
      "<h2>Danh sách phạt</h2>" +
      '<p class="ratebar">Giảm 1 ngày = <strong>' + money(CFG.giaNgay) +
      "</strong> · Combo 1 tuần = <strong>" + money(CFG.giaTuan) + "</strong></p>" +
      (admin ? '<button type="button" class="btn btn-primary" id="btnAddFine">Thêm án phạt</button>' : "") +
      "</div>";

    if (!active.length) {
      html += '<p class="fine-empty">Chưa có ai đang bị phạt.</p>';
    }
    active.forEach(function (p) { html += cardHtml(p, now); });

    if (done.length) {
      html += '<button type="button" class="btn btn-ghost fine-done-toggle" id="btnDone">' +
        (showDone ? "Ẩn án đã xong" : "Xem án đã xong (" + done.length + ")") + "</button>";
      if (showDone) done.forEach(function (p) { html += cardHtml(p, now); });
    }

    if (admin && editing) html += formHtml(editing);

    pane.innerHTML = html;
    bindForm();
  }

  document.getElementById("phatPane").addEventListener("click", function (e) {
    var t = e.target.closest("button");
    if (!t) return;
    if (t.id === "btnAddFine") {
      editing = { id: uid(), ten: "", batDau: keyOf(today()), tuan: 1, ngay: 0, lyDo: "" };
      render();
      var el = document.getElementById("fineForm");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (t.id === "btnDone") { showDone = !showDone; render(); return; }
    var id = t.getAttribute("data-pay") || t.getAttribute("data-edit") ||
      t.getAttribute("data-del") || t.getAttribute("data-minus-day") || t.getAttribute("data-minus-week");
    if (!id) return;
    if (t.hasAttribute("data-pay")) openPay(id);
    if (t.hasAttribute("data-edit")) {
      var found = list.filter(function (p) { return p.id === id; })[0];
      if (found) { editing = copy(found); render(); }
    }
    if (t.hasAttribute("data-del")) removeFine(id);
    if (t.hasAttribute("data-minus-day")) shrink(id, 1);
    if (t.hasAttribute("data-minus-week")) shrink(id, 7);
  });

  function cardHtml(p, now) {
    var st = statusOf(p, now);
    var left = remaining(p, now);
    var total = totalDays(p);
    var passed = Math.max(0, total - Math.min(left, total));
    var pct = total ? Math.round(passed * 100 / total) : 100;
    var hue = hueOf(p, now);
    var label = st === "dang" ? "Đang phạt" : (st === "sap" ? "Sắp phạt" : "Đã xong");
    var html = '<article class="fine-card' + (st === "xong" ? " is-done" : "") +
      '" style="--fine-h: ' + hue + '">' +
      '<div class="fine-top"><h3>' + esc(p.ten) + '</h3><span class="fine-status st-' + st + '">' + label + "</span></div>" +
      '<p class="fine-remain">' + (st === "xong" ? "Hết hạn" : "Còn " + left + " ngày") + "</p>" +
      '<div class="fine-bar" aria-hidden="true"><span style="width: ' + pct + '%"></span></div>' +
      '<dl class="fine-meta">' +
      "<div><dt>Bắt đầu</dt><dd>" + fmt(parseKey(p.batDau)) + "</dd></div>" +
      "<div><dt>Thời gian</dt><dd>" + durationText(p.tuan, p.ngay) + "</dd></div>" +
      "<div><dt>Kết thúc</dt><dd>" + fmt(endOf(p)) + "</dd></div>" +
      "</dl>" +
      (p.lyDo ? '<p class="fine-reason">' + esc(p.lyDo) + "</p>" : "");
    if (st !== "xong") {
      html += '<button type="button" class="btn btn-primary" data-pay="' + esc(p.id) + '">Đóng phạt</button>';
    }
    if (admin) {
      html += '<div class="fine-admin">' +
        '<button type="button" class="btn btn-sm" data-edit="' + esc(p.id) + '">Sửa</button>' +
        '<button type="button" class="btn btn-sm" data-minus-day="' + esc(p.id) + '"' + (left < 1 ? " disabled" : "") + '>−1 ngày</button>' +
        '<button type="button" class="btn btn-sm" data-minus-week="' + esc(p.id) + '"' + (totalDays(p) < 7 ? " disabled" : "") + '>−1 tuần</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-del="' + esc(p.id) + '">Xóa</button>' +
        "</div>";
    }
    html += "</article>";
    return html;
  }

  function formHtml(p) {
    var names = (DATA.nguoi || []).map(function (n) {
      return '<option value="' + esc(n.ten) + '">';
    }).join("");
    var end = endOf(p);
    return '<form class="fine-form" id="fineForm">' +
      "<h3>" + (list.some(function (x) { return x.id === p.id; }) ? "Sửa án phạt" : "Thêm án phạt") + "</h3>" +
      '<label>Tên người phạt<input name="ten" list="fineNames" required value="' + esc(p.ten) + '"></label>' +
      '<datalist id="fineNames">' + names + "</datalist>" +
      '<label>Hình phạt bắt đầu từ ngày<input name="batDau" type="date" required value="' + esc(p.batDau) + '"></label>' +
      '<div class="fine-split">' +
      '<label>Số tuần<input name="tuan" type="number" min="0" max="52" value="' + (+p.tuan || 0) + '"></label>' +
      '<label>Số ngày thêm<input name="ngay" type="number" min="0" max="30" value="' + (+p.ngay || 0) + '"></label>' +
      "</div>" +
      '<p class="fine-preview" id="finePreview">Kết thúc: ' + fmt(end) + " · " + durationText(p.tuan, p.ngay) + "</p>" +
      '<label>Lý do (không bắt buộc)<input name="lyDo" maxlength="80" value="' + esc(p.lyDo) + '"></label>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" id="fineCancel">Hủy</button>' +
      '<button type="submit" class="btn btn-primary">Lưu</button>' +
      "</div></form>";
  }

  function bindForm() {
    var form = document.getElementById("fineForm");
    if (!form) return;
    form.addEventListener("input", function () {
      var draft = readForm(form, editing.id);
      var el = document.getElementById("finePreview");
      if (el) el.textContent = "Kết thúc: " + fmt(endOf(draft)) + " · " + durationText(draft.tuan, draft.ngay);
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var item = readForm(form, editing.id);
      if (!item.ten || !item.batDau || totalDays(item) <= 0) {
        toast("Nhập tên và thời gian phạt");
        return;
      }
      var idx = -1;
      for (var i = 0; i < list.length; i++) if (list[i].id === item.id) idx = i;
      if (idx >= 0) list[idx] = item; else list.unshift(item);
      editing = null;
      saveList();
      render();
      toast("Đã lưu trên máy này. Xuất data.js để mọi người thấy.");
    });
    document.getElementById("fineCancel").addEventListener("click", function () {
      editing = null;
      render();
    });
  }

  function readForm(form, id) {
    var fd = new FormData(form);
    return {
      id: id,
      ten: String(fd.get("ten") || "").trim(),
      batDau: fd.get("batDau"),
      tuan: Math.max(0, parseInt(fd.get("tuan"), 10) || 0),
      ngay: Math.max(0, parseInt(fd.get("ngay"), 10) || 0),
      lyDo: String(fd.get("lyDo") || "").trim()
    };
  }

  function removeFine(id) {
    var p = list.filter(function (x) { return x.id === id; })[0];
    if (!p || !confirm("Xóa án phạt của " + p.ten + "?")) return;
    list = list.filter(function (x) { return x.id !== id; });
    saveList();
    render();
    toast("Đã xóa trên máy này");
  }

  function shrink(id, days) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== id) continue;
      var left = Math.max(0, totalDays(list[i]) - days);
      var sp = splitDays(left);
      list[i].tuan = sp.tuan;
      list[i].ngay = sp.ngay;
    }
    saveList();
    render();
    toast("Đã trừ thời gian. Xuất data.js để mọi người thấy.");
  }

  function openPay(id) {
    var p = list.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var left = remaining(p);
    var state = { tuan: 0, ngay: left > 0 ? 1 : 0, ten: "" };
    var modal = document.getElementById("payModal");
    var body = document.getElementById("payBody");
    modal.hidden = false;

    function chosenDays() { return state.tuan * 7 + state.ngay; }
    function paint() {
      var days = Math.min(chosenDays(), left);
      var sp = splitDays(days);
      var cost = amount(sp.tuan, sp.ngay);
      var newLeft = Math.max(0, left - days);
      var newEnd = addDays(today(), newLeft - 1);
      var full = splitDays(left);
      var fullCost = amount(full.tuan, full.ngay);
      body.innerHTML =
        '<div class="pay-head"><h2 id="payTitle">Đóng phạt</h2>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="payClose">Đóng</button></div>' +
        '<p class="pay-who">Cho <strong>' + esc(p.ten) + "</strong> · còn " + left + " ngày</p>" +
        '<div class="pay-choices">' +
        choiceBtn(0, 1, "1 ngày", money(CFG.giaNgay), left < 1) +
        choiceBtn(1, 0, "1 tuần", money(CFG.giaTuan), left < 7) +
        choiceBtn(full.tuan, full.ngay, "Đóng hết", money(fullCost), left < 1) +
        "</div>" +
        '<div class="fine-split">' +
        '<label>Tuần<input id="payTuan" type="number" min="0" max="52" value="' + state.tuan + '"></label>' +
        '<label>Ngày<input id="payNgay" type="number" min="0" max="30" value="' + state.ngay + '"></label>' +
        "</div>" +
        '<p class="pay-sum">Giảm <strong>' + days + " ngày</strong> · " + money(cost) +
        (sp.tuan ? " · tiết kiệm " + money(sp.tuan * (7 * CFG.giaNgay - CFG.giaTuan)) : "") +
        "</p>" +
        '<p class="pay-after">' + (newLeft ? "Sau khi admin xác nhận còn " + newLeft + " ngày, kết thúc " + fmt(newEnd) : "Sau khi admin xác nhận sẽ hết phạt") + "</p>" +
        '<label>Tên người đóng phạt<input id="payName" required placeholder="Để người bị phạt đối chiếu" value="' + esc(state.ten) + '"></label>' +
        '<button type="button" class="btn btn-primary pay-next" id="payNext">Hiện thông tin và mã QR</button>' +
        '<div id="payConfirm" hidden></div>';
      document.getElementById("payClose").onclick = closePay;
      document.getElementById("payTuan").oninput = function (ev) {
        state.tuan = Math.max(0, parseInt(ev.target.value, 10) || 0);
        paint();
      };
      document.getElementById("payNgay").oninput = function (ev) {
        state.ngay = Math.max(0, parseInt(ev.target.value, 10) || 0);
        paint();
      };
      document.getElementById("payName").oninput = function (ev) { state.ten = ev.target.value; };
      Array.prototype.forEach.call(body.querySelectorAll("[data-choice]"), function (btn) {
        btn.onclick = function () {
          state.tuan = +btn.getAttribute("data-tuan");
          state.ngay = +btn.getAttribute("data-ngay");
          paint();
        };
      });
      document.getElementById("payNext").onclick = function () { showConfirm(p, state, left); };
    }
    function choiceBtn(tuan, ngay, label, price, disabled) {
      var on = state.tuan === tuan && state.ngay === ngay;
      return '<button type="button" class="choice' + (on ? " is-on" : "") + '" data-choice data-tuan="' + tuan +
        '" data-ngay="' + ngay + '"' + (disabled ? " disabled" : "") + "><strong>" + label + "</strong><span>" + price + "</span></button>";
    }
    paint();
  }

  function showConfirm(p, state, left) {
    var name = state.ten.trim();
    if (!name) { toast("Nhập tên người đóng phạt"); document.getElementById("payName").focus(); return; }
    var days = Math.min(state.tuan * 7 + state.ngay, left);
    if (days <= 0) { toast("Chọn số ngày muốn giảm"); return; }
    var sp = splitDays(days);
    var cost = amount(sp.tuan, sp.ngay);
    var box = document.getElementById("payConfirm");
    var note = "Phat " + p.ten + " - " + name;
    box.hidden = false;
    box.innerHTML =
      '<div class="confirm-card">' +
      "<h3>Thông tin để xác nhận</h3>" +
      "<p>Đưa màn hình cho người bị phạt kiểm tra trước khi chuyển tiền.</p>" +
      "<dl>" +
      "<div><dt>Người bị phạt</dt><dd>" + esc(p.ten) + "</dd></div>" +
      "<div><dt>Người đóng</dt><dd>" + esc(name) + "</dd></div>" +
      "<div><dt>Giảm</dt><dd>" + durationText(sp.tuan, sp.ngay) + " (" + days + " ngày)</dd></div>" +
      "<div><dt>Số tiền</dt><dd>" + money(cost) + "</dd></div>" +
      "<div><dt>Nội dung CK</dt><dd>" + esc(note) + "</dd></div>" +
      "</dl></div>" +
      '<figure class="qr-card">' +
      '<img src="' + esc(CFG.qr || "qr-momo.png") + '" alt="Mã QR MoMo nhận phạt">' +
      "<figcaption><strong>" + esc(CFG.chuTaiKhoan || "") + "</strong><span>" + esc(CFG.nganHang || "MoMo") + "</span></figcaption>" +
      "</figure>" +
      '<p class="pay-note">Chuyển đúng <strong>' + money(cost) + "</strong>. Admin trừ ngày sau khi nhận tiền.</p>";
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closePay() {
    document.getElementById("payModal").hidden = true;
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closePay();
  });
  document.getElementById("payModal").addEventListener("click", function (e) {
    if (e.target.id === "payModal") closePay();
  });

  window.Phat = {
    render: render,
    setAdmin: function (on) { admin = !!on; },
    setToast: function (fn) { toast = fn; },
    exportBlock: function () {
      return {
        giaNgay: CFG.giaNgay,
        giaTuan: CFG.giaTuan,
        chuTaiKhoan: CFG.chuTaiKhoan,
        nganHang: CFG.nganHang,
        qr: CFG.qr || "qr-momo.png",
        danhSach: list.map(copy)
      };
    },
    resetLocal: function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      list = (CFG.danhSach || []).map(copy);
      editing = null;
      render();
    }
  };
})();
