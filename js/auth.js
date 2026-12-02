/**
 * AUTH
 * Penjaga halaman berdasarkan sesi login (guru_session di sessionStorage).
 * Pemeriksaan sebenarnya tetap dilakukan server; ini hanya mengarahkan pengguna.
 */
const Auth = (function () {
  "use strict";

  function session() {
    return typeof getGuruSession === "function" ? getGuruSession() : null;
  }

  function role(s) {
    return String((s && s.role) || "").trim().toLowerCase();
  }

  function requireLogin() {
    const s = session();
    if (!s || !s.sessionToken) {
      if (typeof clearGuruSession === "function") clearGuruSession();
      window.location.replace("index.html");
      return null;
    }
    return s;
  }

  function requireAdmin() {
    const s = requireLogin();
    if (!s) return null;
    if (role(s) !== "admin") {
      window.location.replace("dashboard.html");
      return null;
    }
    return s;
  }

  /** Sesi siswa disimpan login.js pada kunci pkl_student (termasuk token dari server). */
  function studentSession() {
    try { return JSON.parse(sessionStorage.getItem("pkl_student") || "null"); }
    catch (e) { return null; }
  }

  function requireStudent() {
    const s = studentSession();
    if (!s || !s.nis || !s.sessionToken) {
      sessionStorage.removeItem("pkl_student");
      window.location.replace("index.html");
      return null;
    }
    return s;
  }

  return {
    session: session, role: role, requireLogin: requireLogin, requireAdmin: requireAdmin,
    studentSession: studentSession, requireStudent: requireStudent
  };
})();