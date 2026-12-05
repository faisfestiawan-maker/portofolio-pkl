/**
 * BRAND
 * Satu tempat untuk nama aplikasi. Ubah nilai di CFG, lalu seluruh teks bertanda
 * data-brand dan judul tab (title ber-atribut data-brand-suffix) ikut berubah.
 *
 *   name   : nama singkat (sidebar, judul tab)        contoh: SIAKAD
 *   full   : nama lengkap                             contoh: Sistem Informasi Akademik
 *   school : nama sekolah                             contoh: SMKN 1 Glagah
 */
const Brand = (function () {
  "use strict";

  const CFG = {
    name: "SIAKAD",
    full: "Sistem Informasi Akademik",
    school: "SMKN 1 Glagah"
  };
  CFG.fullSchool = CFG.full + " " + CFG.school;
  CFG.nameSchool = CFG.name + " " + CFG.school;

  function apply() {
    document.querySelectorAll("[data-brand]").forEach(function (el) {
      const v = CFG[el.getAttribute("data-brand")];
      if (v) el.textContent = v;
    });
    const t = document.querySelector("title[data-brand-suffix]");
    if (t) t.textContent = t.textContent.split(" - ")[0] + " - " + CFG.name;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
  else apply();

  return {
    name: CFG.name, full: CFG.full, school: CFG.school, fullSchool: CFG.fullSchool, nameSchool: CFG.nameSchool,
    title: function (page) { return page + " - " + CFG.name; },
    apply: apply
  };
})();