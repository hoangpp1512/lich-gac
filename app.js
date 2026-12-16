(function () {
  "use strict";

  var DATA = window.LICH_GAC_DATA;
  var AUTH = window.LICH_GAC_AUTH || { taiKhoan: [] };

  var KEY_OVERRIDES = "lichgac.dieuChinh.v1";
  var KEY_NOTES = "lichgac.ghiChu.v1";
  var KEY_SESSION = "lichgac.phien.v1";
  var KEY_THEME = "lichgac.theme.v1";

  var NHOM = { thuong: "general", dem: "night", codinh: "fixed" };

  var WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  var WEEKDAYS_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  /* ---------------- Tiện ích ngày ---------------- */

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function keyOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function parseKey(k) {
    var a = k.split("-");
    return new Date(+a[0], +a[1] - 1, +a[2], 12);
  }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    x.setDate(x.getDate() + n);
    return x;
  }
  function dayDiff(a, b) {
    var ms = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
             Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round(ms / 86400000);
  }
  function fmtShort(d) { return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1); }
  function fmtLong(d) { return WEEKDAYS[d.getDay()] + ", " + fmtShort(d) + "/" + d.getFullYear(); }

  /* ---------------- Dữ liệu & lịch ---------------- */

  var people = DATA.nguoi.map(function (p) {
    return { id: p.id, name: p.ten, slot: p.ca, group: NHOM[p.nhom] || "general" };
  });
  var personById = {};
  DATA.nguoi.forEach(function (p) { personById[p.id] = p; });

  var resolver = window.ScheduleCore.makeResolver(people);
  var anchorDate = parseKey(DATA.ngayGoc);

  function docLocal(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function ghiLocal(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  var overrides = docLocal(KEY_OVERRIDES, {});
  var notes = docLocal(KEY_NOTES, {});

  /** Ca -> người, cho một ngày (đã áp dụng chỉnh tay). */
  function scheduleOf(date) {
    var off = dayDiff(date, anchorDate);
    var state = resolver(off);
    var out = {};
    for (var id in state) out[state[id]] = id;

    var ov = overrides[keyOf(date)] || {};
    for (var s in ov) {
      if (personById[ov[s]]) out[+s] = ov[s];
    }
    return out;
  }

  function noteOf(date) { return notes[keyOf(date)] || ""; }

  /* ---------------- Trạng thái giao diện ---------------- */

  var today = new Date();
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);

  var selectedKey = keyOf(today);
  var editMode = false;
  var range = "today";
  var section = "lich";
  var session = docLocal(KEY_SESSION, null);

  function days() {
    var arr = [];
    for (var i = -1; i <= 5; i++) arr.push(addDays(today, i));
    return arr;
  }

  function isToday(d) { return dayDiff(d, today) === 0; }

  /* ---------------- Đăng nhập ---------------- */

  function bamMatKhau(s) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
      h2 = (h2 ^ (h2 >>> 13)) >>> 0;
    }
    return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
  }
  window.bamMatKhau = bamMatKhau;

  function timTaiKhoan(user, pass) {
    var hash = bamMatKhau(pass);
    for (var i = 0; i < AUTH.taiKhoan.length; i++) {
      var tk = AUTH.taiKhoan[i];
      if (tk.tenDangNhap.toLowerCase() === String(user).trim().toLowerCase() &&
          tk.matKhauHash === hash) return tk;
    }
    return null;
  }

  var authBtn = document.getElementById("authBtn");
  var viewToggle = document.getElementById("viewToggle");
  var loginModal = document.getElementById("loginModal");
  var loginForm = document.getElementById("loginForm");
  var loginError = document.getElementById("loginError");

  function capNhatNutDangNhap() {
    var ok = !!session;
    authBtn.textContent = ok ? "Đăng xuất" : "Đăng nhập";
    viewToggle.hidden = !ok || section === "phat";
    viewToggle.textContent = editMode ? "Xem" : "Chỉnh sửa";
    if (window.Phat) window.Phat.setAdmin(ok);
  }

  function moDangNhap() {
    loginError.hidden = true;
    loginForm.reset();
    loginModal.hidden = false;
    document.getElementById("loginUser").focus();
  }
  function dongDangNhap() { loginModal.hidden = true; }

  authBtn.addEventListener("click", function () {
    if (session) {
      session = null;
      localStorage.removeItem(KEY_SESSION);
      editMode = false;
      capNhatNutDangNhap();
      render();
      toast("Đã đăng xuất");
    } else {
      moDangNhap();
    }
  });

  viewToggle.addEventListener("click", function () {
    editMode = !editMode;
    capNhatNutDangNhap();
    render();
  });

  loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var tk = timTaiKhoan(
      document.getElementById("loginUser").value,
      document.getElementById("loginPass").value
    );
    if (!tk) { loginError.hidden = false; return; }
    session = { tenDangNhap: tk.tenDangNhap, tenHienThi: tk.tenHienThi };
    ghiLocal(KEY_SESSION, session);
    editMode = true;
    dongDangNhap();
    capNhatNutDangNhap();
    render();
    toast("Đã đăng nhập: " + tk.tenHienThi);
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-close-modal]"), function (b) {
    b.addEventListener("click", dongDangNhap);
  });
  loginModal.addEventListener("click", function (e) {
    if (e.target === loginModal) dongDangNhap();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") dongDangNhap();
  });

  /* ---------------- Toast ---------------- */

  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2200);
  }

  /* ---------------- Vẽ dải ngày ---------------- */

  var weeknav = document.getElementById("weeknav");

  function renderNav() {
    var showDays = range === "more" || editMode;
    weeknav.hidden = !showDays;
    document.getElementById("rangeTabs").hidden = editMode;
    Array.prototype.forEach.call(document.querySelectorAll("#rangeTabs .tab"), function (tab) {
      tab.setAttribute("aria-selected", tab.getAttribute("data-range") === range ? "true" : "false");
    });
    if (!showDays) return;
    var html = "";
    days().forEach(function (d) {
      var k = keyOf(d);
      var label = isToday(d) ? "Hôm nay" : (dayDiff(d, today) === -1 ? "Hôm qua" : WEEKDAYS_SHORT[d.getDay()]);
      html += '<button type="button" class="chip" data-day="' + k + '"' +
        (k === selectedKey ? ' aria-current="date"' : "") + '>' +
        '<span class="dow">' + label + "</span>" +
        '<span class="num">' + fmtShort(d) + "</span>" +
        "</button>";
    });
    weeknav.innerHTML = html;
  }

  document.getElementById("sectionTabs").addEventListener("click", function (e) {
    var tab = e.target.closest(".tab");
    if (!tab) return;
    section = tab.getAttribute("data-section");
    if (section === "phat" && window.Phat.refreshRemote) window.Phat.refreshRemote();
    render();
  });

  document.getElementById("rangeTabs").addEventListener("click", function (e) {
    var tab = e.target.closest(".tab");
    if (!tab) return;
    range = tab.getAttribute("data-range");
    if (range === "today") selectedKey = keyOf(today);
    render();
  });

  weeknav.addEventListener("click", function (e) {
    var b = e.target.closest(".chip");
    if (!b) return;
    selectedKey = b.getAttribute("data-day");
    render();
  });

  /* ---------------- Giao diện xem ---------------- */

  function tenCa(so) {
    for (var i = 0; i < DATA.ca.length; i++) if (DATA.ca[i].so === so) return DATA.ca[i];
    return { so: so, gio: "", loai: "Ngày" };
  }

  function tagCua(p) {
    if (!p) return "";
    if (p.nhom === "codinh") return '<span class="shift-tag tag-fixed">Cố định</span>';
    if (p.nhom === "dem") return '<span class="shift-tag tag-night">Chỉ đêm</span>';
    return "";
  }

  /** Ca đang diễn ra (chỉ dùng cho hôm nay). */
  function caHienTai() {
    var now = new Date();
    var minutes = now.getHours() * 60 + now.getMinutes();
    var starts = DATA.ca.map(function (c) {
      var m = /^(\d+)h(?:(\d+))?/.exec(c.gio);
      return { so: c.so, t: (+m[1]) * 60 + (m[2] ? +m[2] : 0) };
    });
    for (var i = 0; i < starts.length; i++) {
      var start = starts[i].t;
      var end = starts[(i + 1) % starts.length].t;
      var inside = end > start ? (minutes >= start && minutes < end)
                               : (minutes >= start || minutes < end);
      if (inside) return starts[i].so;
    }
    return 0;
  }

  function renderDayCard(date) {
    var sch = scheduleOf(date);
    var nowShift = isToday(date) ? caHienTai() : 0;
    var html = '<div class="daycard">';
    html += '<div class="daycard-head">' +
      "<h2>" + WEEKDAYS[date.getDay()] + "</h2>" +
      '<span class="date">' + fmtShort(date) + "/" + date.getFullYear() + "</span>" +
      (isToday(date) ? '<span class="badge">HÔM NAY</span>' : "") +
      "</div>";
    html += '<ul class="shiftlist">';
    DATA.ca.forEach(function (c) {
      var p = personById[sch[c.so]];
      var night = c.loai === "Đêm";
      html += '<li class="shift-row' + (night ? " is-night" : "") +
        (nowShift === c.so ? " is-now" : "") + '">' +
        '<div class="shift-time">' + c.gio + "<small>Ca " + c.so + " · " + c.loai + "</small></div>" +
        '<div class="shift-name">' + (p ? p.ten : "—") +
        (nowShift === c.so ? ' <span class="now-pill">Đang gác</span>' : "") + "</div>" +
        "<div>" + tagCua(p) + "</div>" +
        "</li>";
    });
    html += "</ul>";
    var note = noteOf(date);
    if (note) html += '<p class="daynote">📌 ' + escapeHtml(note) + "</p>";
    html += "</div>";
    return html;
  }

  function renderTableDates() {
    var ds = days();
    var html = '<div class="tablewrap"><table><thead><tr><th class="corner">Ca / Ngày</th>';
    ds.forEach(function (d) {
      html += '<th class="' + (isToday(d) ? "is-today" : "") + '">' +
        WEEKDAYS[d.getDay()] + '<span class="dow-sm">' + fmtShort(d) +
        (isToday(d) ? " · hôm nay" : "") + "</span></th>";
    });
    html += "</tr></thead><tbody>";

    DATA.ca.forEach(function (c) {
      var night = c.loai === "Đêm";
      html += '<tr class="' + (night ? "night" : "day") + '">';
      html += '<th class="shiftcell"><span class="n">' + c.so + "</span>" +
        '<span class="t">' + c.gio + "</span>" +
        '<span class="k">' + c.loai + "</span></th>";
      ds.forEach(function (d) {
        var p = personById[scheduleOf(d)[c.so]];
        html += '<td class="' + (isToday(d) ? "is-today" : "") + '">' +
          '<span class="nm">' + (p ? p.ten : "—") + "</span>" +
          (p && p.nhom !== "thuong" ? " " + tagCua(p) : "") +
          "</td>";
      });
      html += "</tr>";
    });
    html += "</tbody></table></div>";
    return html;
  }

  function renderView() {
    var wide = window.matchMedia("(min-width: 880px)").matches;
    if (range === "more" && wide) {
      document.getElementById("view").innerHTML = renderTableDates();
      return;
    }
    var date = range === "today" ? today : parseKey(selectedKey);
    document.getElementById("view").innerHTML = renderDayCard(date);
  }

  /* ---------------- Trình chỉnh sửa ---------------- */

  function renderEditor() {
    var date = parseKey(selectedKey);
    var sch = scheduleOf(date);
    var html = '<div class="editcard">';
    html += '<div class="editcard-head">' +
      "<h2>" + fmtLong(date) + (isToday(date) ? ' <span class="badge">HÔM NAY</span>' : "") + "</h2>" +
      '<input id="noteInput" type="text" maxlength="120" placeholder="Ghi chú cho ngày này (không bắt buộc)" value="' +
      escapeAttr(noteOf(date)) + '">' +
      "</div>";

    var used = {};
    DATA.ca.forEach(function (c) {
      var pid = sch[c.so] || "";
      if (pid) used[pid] = (used[pid] || 0) + 1;
      html += '<div class="editrow' + (c.loai === "Đêm" ? " is-night" : "") + '">' +
        '<div class="lbl">' + c.gio + "<small>Ca " + c.so + " · " + c.loai + "</small></div>" +
        '<select data-shift="' + c.so + '" aria-label="Người gác ca ' + c.so + '">' +
        '<option value="">— trống —</option>';
      DATA.nguoi.forEach(function (p) {
        html += '<option value="' + p.id + '"' + (p.id === pid ? " selected" : "") + ">" +
          escapeHtml(p.ten) + "</option>";
      });
      html += "</select></div>";
    });
    html += "</div>";

    var trung = Object.keys(used).filter(function (id) { return used[id] > 1; });
    if (trung.length) {
      html += '<p class="dupe-warn">⚠ Cùng một người đang ở nhiều ca trong ngày: ' +
        trung.map(function (id) { return escapeHtml(personById[id].ten); }).join(", ") + "</p>";
    }

    document.getElementById("editor").innerHTML = html;

    Array.prototype.forEach.call(document.querySelectorAll("#editor select"), function (sel) {
      sel.addEventListener("change", function () {
        var k = keyOf(date);
        var map = overrides[k] || {};
        var shift = sel.getAttribute("data-shift");
        if (sel.value) map[shift] = sel.value;
        else delete map[shift];
        if (Object.keys(map).length) overrides[k] = map;
        else delete overrides[k];
        ghiLocal(KEY_OVERRIDES, overrides);
        renderEditor();
        toast("Đã lưu trên máy này");
      });
    });

    var noteInput = document.getElementById("noteInput");
    noteInput.addEventListener("change", function () {
      var k = keyOf(date);
      var v = noteInput.value.trim();
      if (v) notes[k] = v; else delete notes[k];
      ghiLocal(KEY_NOTES, notes);
      toast("Đã lưu ghi chú");
    });
  }

  /* ---------------- Xuất dữ liệu để đưa lên GitHub ---------------- */

  function xuatDataJs() {
    var out = {
      tieuDe: DATA.tieuDe,
      phuDe: DATA.phuDe,
      ngayGoc: DATA.ngayGoc,
      ca: DATA.ca,
      nguoi: DATA.nguoi,
      ghiChu: notes,
      dieuChinh: overrides,
      phat: window.Phat ? window.Phat.exportBlock() : (DATA.phat || {})
    };
    var text = "/* Dữ liệu lịch gác — tải từ trang quản trị ngày " +
      fmtShort(new Date()) + "/" + new Date().getFullYear() + " */\n" +
      "window.LICH_GAC_DATA = " + JSON.stringify(out, null, 2) + ";\n";
    return text;
  }

  function taiFile(ten, noiDung) {
    var blob = new Blob([noiDung], { type: "text/javascript;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = ten;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ---------------- Banner + nút sửa ---------------- */

  function renderBanner() {
    var banner = document.getElementById("banner");
    if (!session) { banner.hidden = true; return; }
    banner.hidden = false;
    if (section === "phat") {
      banner.innerHTML =
        "<strong>Chế độ quản trị</strong>" +
        '<span class="grow">Sửa án phạt ở dưới. Bật “Tự động cập nhật” để ghi thẳng lên web, hoặc bấm “Xuất data.js”.</span>' +
        '<button class="btn btn-sm" id="btnExport">Xuất data.js</button>' +
        '<button class="btn btn-sm btn-danger" id="btnResetPhat">Hoàn tác phạt</button>';
      document.getElementById("btnExport").addEventListener("click", exportClick);
      document.getElementById("btnResetPhat").addEventListener("click", function () {
        if (!confirm("Bỏ các sửa án phạt chưa xuất trên máy này?")) return;
        window.Phat.resetLocal();
        toast("Đã hoàn tác án phạt");
      });
      return;
    }
    banner.innerHTML =
      "<strong>Chế độ quản trị</strong>" +
      '<span class="grow">Sửa ca bằng ô chọn. Thay đổi lưu trên máy này; bấm “Xuất data.js” rồi thay file trên GitHub để mọi người thấy.</span>' +
      '<button class="btn btn-sm" id="btnExport">Xuất data.js</button>' +
      '<button class="btn btn-sm btn-danger" id="btnReset">Bỏ chỉnh tay</button>';

    document.getElementById("btnExport").addEventListener("click", exportClick);

    document.getElementById("btnReset").addEventListener("click", function () {
      if (!confirm("Bỏ toàn bộ chỉnh tay và ghi chú trên máy này?")) return;
      overrides = {};
      notes = {};
      ghiLocal(KEY_OVERRIDES, {});
      ghiLocal(KEY_NOTES, {});
      render();
      toast("Đã bỏ chỉnh tay");
    });
  }

  /* ---------------- Vẽ toàn bộ ---------------- */

  function exportClick() {
    var text = xuatDataJs();
    taiFile("data.js", text);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast("Đã tải data.js và copy nội dung");
      }, function () { toast("Đã tải data.js"); });
    } else {
      toast("Đã tải data.js");
    }
  }

  function render() {
    document.body.classList.toggle("is-phat", section === "phat");
    syncThemeColor();
    Array.prototype.forEach.call(document.querySelectorAll("#sectionTabs .tab"), function (tab) {
      tab.setAttribute("aria-selected", tab.getAttribute("data-section") === section ? "true" : "false");
    });
    var lich = section === "lich";
    document.getElementById("rangeTabs").hidden = !lich;
    document.getElementById("weeknav").hidden = !lich;
    document.getElementById("view").hidden = !lich || editMode;
    document.getElementById("editor").hidden = !lich || !editMode;
    document.getElementById("phatPane").hidden = lich;
    if (lich) renderNav();
    renderBanner();
    if (!lich) window.Phat.render();
    else if (editMode) renderEditor();
    else renderView();
    viewToggle.hidden = !session || !lich;
    viewToggle.textContent = editMode ? "Xem" : "Chỉnh sửa";
    document.getElementById("footNote").textContent = lich
      ? "Giờ gác theo bảng phân ca. Cần chỉnh sửa? Đăng nhập bằng tài khoản quản trị."
      : "Đóng phạt hiện mã QR. Admin trừ ngày sau khi nhận tiền.";
  }

  /* ---------------- Sáng / tối ---------------- */

  function apDungTheme(theme) {
    var dark = theme === "dark";
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    var btn = document.getElementById("themeBtn");
    btn.textContent = dark ? "Sáng" : "Tối";
    btn.setAttribute("aria-label", dark ? "Chuyển giao diện sáng" : "Chuyển giao diện tối");
    btn.title = dark ? "Đang tối · bấm để sang sáng" : "Đang sáng · bấm để sang tối";
    syncThemeColor();
    ghiLocal(KEY_THEME, dark ? "dark" : "light");
  }

  function syncThemeColor() {
    var meta = document.getElementById("themeColor");
    if (!meta) return;
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (section === "phat") meta.setAttribute("content", dark ? "#140a0e" : "#fff7f4");
    else meta.setAttribute("content", dark ? "#0b1220" : "#f2f5fa");
  }

  document.getElementById("themeBtn").addEventListener("click", function () {
    var cur = document.documentElement.getAttribute("data-theme");
    apDungTheme(cur === "dark" ? "light" : "dark");
  });

  /* ---------------- Khởi động ---------------- */

  window.xuatDataJs = xuatDataJs; // dùng cho trang quản trị / kiểm thử
  window.Phat.setToast(toast);
  window.Phat.setAdmin(!!session);

  apDungTheme(docLocal(KEY_THEME, "light"));

  document.getElementById("appTitle").textContent = DATA.tieuDe || "LỊCH GÁC";
  document.getElementById("appSub").textContent = DATA.phuDe || "";
  document.title = (DATA.tieuDe || "Lịch gác") + " · " + fmtShort(today);

  editMode = false;
  capNhatNutDangNhap();
  render();

  var mq = window.matchMedia("(min-width: 880px)");
  var onResize = function () { if (!editMode) renderView(); };
  if (mq.addEventListener) mq.addEventListener("change", onResize);
  else if (mq.addListener) mq.addListener(onResize);

  // Cập nhật khi quay lại tab (qua nửa đêm thì "hôm nay" đổi)
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (window.Phat.refreshRemote) window.Phat.refreshRemote();
    var n = new Date();
    n = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12);
    if (keyOf(n) !== keyOf(today)) {
      today = n;
      selectedKey = keyOf(today);
      render();
    }
  });

  /* ---------------- Escape ---------------- */

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escapeAttr(s) { return escapeHtml(s); }
})();
