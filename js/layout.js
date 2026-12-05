/**
 * LAYOUT
 * Sidebar dan topbar bersama untuk semua halaman, menu menyesuaikan peran.
 *
 * Menambah menu baru: tambahkan satu baris pada MENU di bawah.
 */
const PKLLayout = (function () {
  "use strict";

  // Nama aplikasi diambil dari js/brand.js; nilai cadangan bila berkas itu belum dimuat
  const BRAND = typeof Brand !== "undefined" ? Brand : { name: "SIAKAD", school: "SMKN 1 Glagah" };

  const MENU = [
    { type: "section", label: "Menu", roles: ["siswa"] },
    { type: "item", id: "ringkasan", label: "Ringkasan Akademik", icon: "fa-chart-simple", href: "siswa-ringkasan.html", roles: ["siswa"] },
    { type: "item", id: "portofolio", label: "Portofolio PKL", icon: "fa-folder-open", href: "siswa.html", roles: ["siswa"] },
    { type: "section", label: "Menu", roles: ["admin", "guru"] },
    { type: "item", id: "dashboard", label: "Dashboard", icon: "fa-gauge-high", href: "dashboard.html", roles: ["admin", "guru"] },
    { type: "section", label: "Mengajar", roles: ["admin", "guru"] },
    { type: "item", id: "presensi", label: "Presensi & Jurnal", icon: "fa-clipboard-user", href: "presensi.html", roles: ["admin", "guru"] },
    { type: "item", id: "tugas", label: "Tugas Siswa", icon: "fa-file-pen", href: "tugas.html", roles: ["admin", "guru"] },
    { type: "section", label: "Data Master", roles: ["admin"] },
    { type: "item", id: "kelas", label: "Kelas", icon: "fa-school", href: "admin-kelas.html", roles: ["admin"] },
    { type: "item", id: "siswa", label: "Siswa", icon: "fa-user-graduate", href: "admin-siswa.html", roles: ["admin"] },
    { type: "item", id: "guru", label: "Guru", icon: "fa-chalkboard-user", href: "admin-guru.html", roles: ["admin"] },
    { type: "item", id: "mapel", label: "Mata Pelajaran", icon: "fa-book", href: "admin-mapel.html", roles: ["admin"] },
    { type: "item", id: "penugasan", label: "Penugasan Guru", icon: "fa-clipboard-list", href: "admin-penugasan.html", roles: ["admin"] },
    { type: "section", label: "Akun", roles: ["admin", "guru"] },
    { type: "item", id: "password", label: "Ganti Password", icon: "fa-key", href: "ganti-password.html", roles: ["admin", "guru"] }
  ];

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function menuHtml(active, role, onDashboardPage) {
    return MENU.filter(function (m) { return m.roles.indexOf(role) !== -1; })
      .map(function (m) {
        if (m.type === "section") return '<div class="menu-section">' + esc(m.label) + "</div>";
        if (m.id === "dashboard" && onDashboardPage) {
          return '<button type="button" class="menu-item active" data-target="overviewSection">' +
            '<i class="fa-solid ' + m.icon + '"></i><span>' + esc(m.label) + "</span></button>";
        }
        return '<a class="menu-item' + (active === m.id ? " active" : "") + '" href="' + m.href + '">' +
          '<i class="fa-solid ' + m.icon + '"></i><span>' + esc(m.label) + "</span></a>";
      }).join("");
  }

  function currentRole() {
    const r = Auth.role(Auth.session());
    return r === "admin" ? "admin" : "guru";
  }

  function logout() {
    const wasStudent = !!sessionStorage.getItem("pkl_student");
    if (wasStudent && typeof apiPost === "function") {
      // beri tahu server agar token dicabut; tidak menunggu hasilnya
      try { apiPost("siswaLogout", {}).catch(function () {}); } catch (e) { /* abaikan */ }
    }
    try {
      Object.keys(sessionStorage).filter(function (k) { return k.indexOf("pklc:") === 0; })
        .forEach(function (k) { sessionStorage.removeItem(k); });
    } catch (e) { /* abaikan */ }
    sessionStorage.removeItem("pkl_student");
    if (typeof clearGuruSession === "function") clearGuruSession();
    window.location.href = "index.html";
  }

  /**
   * Sidebar responsif: di layar sempit (<= 800px) sidebar tersembunyi dan dibuka lewat tombol menu.
   * Ditutup otomatis saat menu dipilih, latar gelap diketuk, tombol Esc ditekan, sidebar digeser ke kiri,
   * atau layar diputar/diperlebar. Saat tertutup, sidebar tidak bisa difokuskan (inert).
   */
  function initSidebar() {
    const sidebar = document.querySelector(".sidebar");
    const toggle = document.querySelector(".sidebar-toggle");
    if (!sidebar || !toggle || sidebar.dataset.ready) return;
    sidebar.dataset.ready = "1";
    if (!sidebar.id) sidebar.id = "sidebar";

    const mq = window.matchMedia("(max-width: 800px)");
    let backdrop = document.querySelector(".sidebar-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.className = "sidebar-backdrop";
      document.body.appendChild(backdrop);
    }
    toggle.setAttribute("aria-controls", sidebar.id);

    function setOpen(open) {
      const on = !!open && mq.matches;
      sidebar.classList.toggle("open", on);
      backdrop.classList.toggle("show", on);
      document.body.classList.toggle("sidebar-open", on);
      toggle.setAttribute("aria-expanded", on ? "true" : "false");
      toggle.setAttribute("aria-label", on ? "Tutup menu" : "Buka menu");
      if (mq.matches && !on) {
        sidebar.setAttribute("inert", "");
        sidebar.setAttribute("aria-hidden", "true");
      } else {
        sidebar.removeAttribute("inert");
        sidebar.removeAttribute("aria-hidden");
      }
    }

    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(!sidebar.classList.contains("open"));
    });
    backdrop.addEventListener("click", function () { setOpen(false); });
    sidebar.addEventListener("click", function (e) {
      if (e.target.closest(".menu-item")) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && sidebar.classList.contains("open")) { setOpen(false); toggle.focus(); }
    });

    let startX = null;
    sidebar.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    sidebar.addEventListener("touchend", function (e) {
      if (startX !== null && e.changedTouches[0].clientX - startX < -60) setOpen(false);
      startX = null;
    }, { passive: true });

    if (mq.addEventListener) mq.addEventListener("change", function () { setOpen(false); });
    else if (mq.addListener) mq.addListener(function () { setOpen(false); });
    setOpen(false);
  }

  /**
   * Memberi atribut data-label pada sel tabel .admin-table (diambil dari judul kolom)
   * agar di layar sempit tiap baris tampil sebagai kartu berlabel.
   */
  function labelTables(scope) {
    (scope || document).querySelectorAll("table.admin-table").forEach(function (table) {
      const heads = [].slice.call(table.querySelectorAll("thead th")).map(function (th) { return th.textContent.trim(); });
      table.querySelectorAll("tbody tr, tfoot tr").forEach(function (tr) {
        let col = 0;
        [].slice.call(tr.children).forEach(function (td) {
          const span = Number(td.getAttribute("colspan") || 1);
          if (!td.hasAttribute("data-label")) td.setAttribute("data-label", span > 1 ? "" : (heads[col] || ""));
          col += span;
        });
      });
    });
  }

  function watchTables(target) {
    let queued = false;
    function run() { queued = false; labelTables(target); }
    new MutationObserver(function () {
      if (!queued) { queued = true; window.requestAnimationFrame(run); }
    }).observe(target, { childList: true, subtree: true });
    labelTables(target);
  }

  /** Dipakai dashboard.html yang sudah punya kerangka sendiri. */
  function renderMenuOnly() {
    const nav = document.getElementById("sidebarMenu");
    if (!nav) return;
    nav.innerHTML = menuHtml("dashboard", currentRole(), true);
    // Tautan antarhalaman tidak boleh ikut ditangani logika tab milik dashboard.js
    nav.querySelectorAll("a.menu-item").forEach(function (a) {
      a.addEventListener("click", function (e) { e.stopImmediatePropagation(); });
    });
    const roleLabel = document.querySelector(".sidebar-user .user-info span");
    if (roleLabel) roleLabel.textContent = currentRole() === "admin" ? "Administrator" : "Guru";
    initSidebar();
  }

  /** Dipakai halaman admin: membangun seluruh kerangka dan mengembalikan wadah isi. */
  function mount(opts) {
    const student = opts.student ? Auth.studentSession() : null;
    const s = student || Auth.session() || {};
    const role = student ? "siswa" : currentRole();
    const app = document.getElementById("app");
    const nama = s.nama || "Pengguna";
    const roleLabel = student ? (s.kelas ? "Kelas " + s.kelas : "Siswa") : (role === "admin" ? "Administrator" : "Guru");

    app.innerHTML =
      '<div class="dashboard-layout">' +
        '<aside class="sidebar" id="sidebar">' +
          '<div class="sidebar-header">' +
            '<div class="sidebar-logo"><img src="assets/logo.png" alt="Logo SMKN 1 Glagah"></div>' +
            '<div class="sidebar-brand"><strong data-brand="name">' + esc(BRAND.name) + '</strong><span data-brand="school">' + esc(BRAND.school) + '</span></div>' +
          "</div>" +
          '<nav class="sidebar-menu" aria-label="Menu utama">' + menuHtml(opts.active, role, false) + "</nav>" +
          '<div class="sidebar-footer"><div class="sidebar-user">' +
            '<div class="user-avatar">' + esc(nama.charAt(0).toUpperCase()) + "</div>" +
            '<div class="user-info"><strong>' + esc(nama) + "</strong><span>" + esc(roleLabel) + "</span></div>" +
          "</div></div>" +
        "</aside>" +
        '<main class="dashboard-main">' +
          '<header class="dashboard-topbar">' +
            '<div class="topbar-left">' +
              '<button class="sidebar-toggle" type="button" aria-label="Buka menu"><i class="fa-solid fa-bars"></i></button>' +
              '<div class="page-heading"><h1>' + esc(opts.title) + "</h1><p>" + esc(opts.subtitle || "") + "</p></div>" +
            "</div>" +
            '<div class="topbar-actions"><button type="button" class="btn btn-secondary" id="btnLogout">' +
              '<i class="fa-solid fa-right-from-bracket"></i> Keluar</button></div>' +
          "</header>" +
          '<div class="dashboard-content"><div id="pageBody"></div></div>' +
        "</main>" +
      "</div>";

    document.title = opts.title + " - " + BRAND.name;
    document.getElementById("btnLogout").addEventListener("click", logout);

    initSidebar();
    watchTables(document.getElementById("pageBody"));

    return document.getElementById("pageBody");
  }

  if (document.body.dataset.page === "dashboard") renderMenuOnly();

  return { mount: mount, renderMenuOnly: renderMenuOnly, initSidebar: initSidebar, labelTables: labelTables };
})();