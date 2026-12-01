/**
 * LAYOUT
 * Sidebar dan topbar bersama untuk semua halaman, menu menyesuaikan peran.
 *
 * Menambah menu baru: tambahkan satu baris pada MENU di bawah.
 */
const PKLLayout = (function () {
  "use strict";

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
    sessionStorage.removeItem("pkl_student");
    if (typeof clearGuruSession === "function") clearGuruSession();
    window.location.href = "index.html";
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
            '<div class="sidebar-brand"><strong>PKL Monitor</strong><span>SMKN 1 Glagah</span></div>' +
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

    document.title = opts.title + " - PKL Monitor";
    document.getElementById("btnLogout").addEventListener("click", logout);

    const sidebar = document.getElementById("sidebar");
    app.querySelector(".sidebar-toggle").addEventListener("click", function (e) {
      e.stopPropagation();
      sidebar.classList.toggle("open");
    });
    app.querySelector(".dashboard-main").addEventListener("click", function () {
      sidebar.classList.remove("open");
    });

    return document.getElementById("pageBody");
  }

  if (document.body.dataset.page === "dashboard") renderMenuOnly();

  return { mount: mount, renderMenuOnly: renderMenuOnly };
})();