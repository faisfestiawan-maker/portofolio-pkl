/**
 * UI BERSAMA
 * Utilitas dasar yang dipakai semua halaman setelah login:
 * escape HTML, toast, pemanggil API, modal, dan formulir sederhana.
 */
const UI = (function () {
  "use strict";

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function norm(v) {
    return String(v == null ? "" : v).trim().toLowerCase().replace(/\s+/g, " ");
  }

  function unique(list) {
    const seen = {};
    return list.filter(function (v) {
      const k = norm(v);
      if (!k || seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  function toast(message, type) {
    let box = document.getElementById("toastBox");
    if (!box) {
      box = document.createElement("div");
      box.id = "toastBox";
      box.className = "toast-box";
      document.body.appendChild(box);
    }
    const t = document.createElement("div");
    t.className = "toast " + (type || "info");
    t.textContent = message;
    box.appendChild(t);
    setTimeout(function () {
      t.classList.add("out");
      setTimeout(function () { t.remove(); }, 300);
    }, 4000);
  }

  async function call(action, payload) {
    const result = await apiPost(action, payload || {});
    if (!result || result.success !== true) {
      let message = (result && result.message) || "Permintaan gagal.";
      if (/^action tidak dikenal/i.test(message)) {
        message += ". Backend Apps Script belum diperbarui: salin Code.gs dan AdminTambahan.gs terbaru, lalu Deploy > Manage deployments > Edit > New version.";
      }
      if (/sesi/i.test(message)) {
        clearGuruSession();
        sessionStorage.removeItem("pkl_student");
        toast(message, "error");
        setTimeout(function () { window.location.replace("index.html"); }, 1200);
      }
      throw new Error(message);
    }
    return result;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy") ? resolve() : reject(new Error("copy gagal")); }
      catch (e) { reject(e); }
      finally { ta.remove(); }
    });
  }

  function openModal(o) {
    const el = document.createElement("div");
    el.className = "modal ui-modal";
    el.innerHTML =
      '<div class="modal-content" style="width:min(' + (o.width || 520) + 'px,100%)">' +
        '<div class="modal-header"><h2>' + esc(o.title) + '</h2>' +
        '<button type="button" class="modal-close" aria-label="Tutup">&times;</button></div>' +
        '<div class="modal-body">' + o.body + '<p class="form-error hidden" data-error></p></div>' +
        (o.hideFooter ? "" :
          '<div class="modal-footer">' +
          '<button type="button" class="btn btn-secondary" data-cancel>' + esc(o.cancelText || "Batal") + "</button>" +
          '<button type="button" class="btn btn-primary" data-confirm>' + esc(o.confirmText || "Simpan") + "</button></div>") +
      "</div>";
    document.body.appendChild(el);

    function close() {
      document.removeEventListener("keydown", onKey);
      el.remove();
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);

    el.querySelector(".modal-close").addEventListener("click", close);
    const cancel = el.querySelector("[data-cancel]");
    if (cancel) cancel.addEventListener("click", close);
    el.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", close); });

    const confirm = el.querySelector("[data-confirm]");
    const errBox = el.querySelector("[data-error]");
    if (confirm && o.onConfirm) {
      confirm.addEventListener("click", async function () {
        errBox.classList.add("hidden");
        const label = confirm.textContent;
        confirm.disabled = true;
        confirm.textContent = "Memproses...";
        try {
          const keepOpen = await o.onConfirm(el);
          if (keepOpen !== false) close();
        } catch (e) {
          errBox.textContent = e.message || "Terjadi kesalahan.";
          errBox.classList.remove("hidden");
        } finally {
          confirm.disabled = false;
          confirm.textContent = label;
        }
      });
    }

    const first = el.querySelector("input:not([readonly]), select");
    if (first) first.focus();
    return { el: el, close: close };
  }

  function fieldHtml(f) {
    const id = "f_" + f.name;
    let control;
    if (f.type === "select") {
      control = '<select id="' + id + '" name="' + f.name + '">' +
        (f.options || []).map(function (o) {
          return '<option value="' + esc(o.value) + '"' + (norm(o.value) === norm(f.value) ? " selected" : "") + ">" + esc(o.label) + "</option>";
        }).join("") + "</select>";
    } else {
      control = '<input id="' + id + '" name="' + f.name + '" type="' + (f.type || "text") + '" value="' + esc(f.value || "") + '"' +
        ' placeholder="' + esc(f.placeholder || "") + '"' + (f.readonly ? " readonly" : "") +
        (f.list ? ' list="' + f.list + '"' : "") + ' autocomplete="off">';
    }
    return '<div class="form-group"><label for="' + id + '">' + esc(f.label) + "</label>" + control +
      (f.hint ? '<small class="field-hint">' + esc(f.hint) + "</small>" : "") + "</div>";
  }

  function readForm(el) {
    const values = {};
    el.querySelectorAll("[name]").forEach(function (i) { values[i.name] = String(i.value || "").trim(); });
    return values;
  }

  function datalistHtml(id, items) {
    return '<datalist id="' + id + '">' + items.map(function (v) { return '<option value="' + esc(v) + '">'; }).join("") + "</datalist>";
  }

  /** Form modal sederhana: fields + submit(values). */
  function formModal(o) {
    return openModal({
      title: o.title,
      confirmText: o.confirmText,
      width: o.width,
      body: (o.datalists || "") + o.fields.map(fieldHtml).join(""),
      onConfirm: async function (el) {
        const values = readForm(el);
        for (let i = 0; i < o.fields.length; i++) {
          const f = o.fields[i];
          if (f.required && !values[f.name]) throw new Error(f.label + " wajib diisi.");
        }
        await o.submit(values);
      }
    });
  }

  function confirmModal(title, message, confirmText, onConfirm, danger) {
    const m = openModal({ title: title, body: '<p class="muted">' + message + "</p>", confirmText: confirmText, onConfirm: onConfirm, width: 440 });
    if (danger) {
      const b = m.el.querySelector("[data-confirm]");
      b.classList.remove("btn-primary");
      b.classList.add("btn-danger");
    }
    return m;
  }

  function askDelete(o) {
    confirmModal(
      "Hapus " + o.what,
      "Hapus <strong>" + esc(o.name) + "</strong>? Tindakan ini tidak dapat dibatalkan.",
      "Hapus",
      async function () {
        const r = await call(o.action, o.payload);
        toast(r.message, "success");
        o.done();
      },
      true
    );
  }

  function pad2(n) { return String(n).padStart(2, "0"); }

  function isoDate(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }

  function todayIso() { return isoDate(new Date()); }

  function addDaysIso(iso, n) {
    const d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() + n);
    return isoDate(d);
  }

  function formatDateId(iso, short) {
    if (!iso) return "-";
    const d = new Date(iso + "T00:00:00");
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("id-ID", short
      ? { day: "2-digit", month: "short", year: "numeric" }
      : { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  /* ---------- pemuatan pustaka berat sesuai kebutuhan ---------- */
  const PDF_LIBS = [
    "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"
  ];
  const XLSX_LIB = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
  const scriptPromises = {};
  let pdfPromise = null;

  function loadScript(src) {
    if (!scriptPromises[src]) {
      scriptPromises[src] = new Promise(function (resolve, reject) {
        const el = document.createElement("script");
        el.src = src;
        el.async = true;
        el.onload = function () { resolve(); };
        el.onerror = function () { delete scriptPromises[src]; el.remove(); reject(new Error("Gagal memuat " + src)); };
        document.head.appendChild(el);
      });
    }
    return scriptPromises[src];
  }

  function pdfReady() {
    try {
      const J = window.jspdf && window.jspdf.jsPDF;
      return !!J && typeof new J().autoTable === "function";
    } catch (e) { return false; }
  }

  /** Memuat jsPDF + AutoTable hanya saat dibutuhkan (dan hanya sekali). */
  function ensurePdfLibs() {
    if (pdfReady()) return Promise.resolve();
    if (!pdfPromise) {
      pdfPromise = loadScript(PDF_LIBS[0]).then(function () { return loadScript(PDF_LIBS[1]); }).then(function () {
        if (!pdfReady()) throw new Error("tidak lengkap");
      }).catch(function () {
        pdfPromise = null;
        throw new Error("Pustaka PDF gagal dimuat. Periksa koneksi internet lalu coba lagi.");
      });
    }
    return pdfPromise;
  }

  function ensureXlsx() {
    if (typeof XLSX !== "undefined") return Promise.resolve();
    return loadScript(XLSX_LIB).then(function () {
      if (typeof XLSX === "undefined") throw new Error("tidak lengkap");
    }).catch(function () {
      throw new Error("Pustaka Excel gagal dimuat. Periksa koneksi internet lalu coba lagi.");
    });
  }

  /** Menjalankan fungsi saat browser sedang senggang (untuk mengunduh pustaka di latar belakang). */
  function idle(fn) {
    (window.requestIdleCallback || function (f) { return setTimeout(f, 1500); })(fn);
  }

  /* ---------- cache tampilan (stale-while-revalidate) ---------- */
  const CACHE_TTL = 15 * 60 * 1000;

  function cacheScope() {
    try {
      const g = JSON.parse(sessionStorage.getItem("guru_session") || "null");
      const s = JSON.parse(sessionStorage.getItem("pkl_student") || "null");
      return String((g && g.sessionToken) || (s && s.sessionToken) || "").slice(-8);
    } catch (e) { return ""; }
  }

  function cacheName(key) { return "pklc:" + cacheScope() + ":" + key; }

  function cacheGet(key, ttl) {
    try {
      const raw = sessionStorage.getItem(cacheName(key));
      if (!raw) return null;
      const o = JSON.parse(raw);
      return Date.now() - o.t < (ttl || CACHE_TTL) ? o.d : null;
    } catch (e) { return null; }
  }

  function cacheSet(key, data) {
    try { sessionStorage.setItem(cacheName(key), JSON.stringify({ t: Date.now(), d: data })); }
    catch (e) { /* penyimpanan penuh: abaikan */ }
  }

  function cacheClear() {
    try {
      Object.keys(sessionStorage).filter(function (k) { return k.indexOf("pklc:") === 0; })
        .forEach(function (k) { sessionStorage.removeItem(k); });
    } catch (e) { /* abaikan */ }
  }

  /**
   * Tampilkan data tersimpan dulu (bila ada) agar halaman terasa instan, lalu muat data terbaru
   * di latar belakang dan perbarui tampilan hanya bila isinya berubah.
   * render(data, dariCache) dipanggil sekali atau dua kali.
   */
  function swr(key, fetcher, render, opts) {
    opts = opts || {};
    const cached = opts.skipCache ? null : cacheGet(key, opts.ttl);
    let shown = null;
    if (cached !== null) {
      shown = JSON.stringify(cached);
      try { render(cached, true); } catch (e) { console.error(e); }
    }
    return fetcher().then(function (fresh) {
      cacheSet(key, fresh);
      if (shown === null || JSON.stringify(fresh) !== shown) render(fresh, false);
      return fresh;
    }).catch(function (e) {
      if (shown !== null) { toast("Gagal memperbarui data: " + e.message, "error"); return cached; }
      throw e;
    });
  }

  /**
   * Dialog reset jurnal/tugas untuk pergantian semester.
   * o = { type: "jurnal" | "tugas", currentIds: [penugasan yang dicentang awal], onDone: fungsi }
   * Aman: hanya kelas milik guru, wajib mengetik RESET, dan jumlah data ditampilkan sebelum dihapus.
   */
  function resetDialog(o) {
    const isJurnal = o.type === "jurnal";
    const noun = isJurnal ? "jurnal" : "tugas";
    const child = isJurnal ? "data kehadiran siswa" : "nilai tugas siswa";
    let items = [];

    const m = openModal({
      title: "Reset " + noun,
      width: 560,
      confirmText: "Reset sekarang",
      body: '<div id="rsBody"><p class="muted">Memuat data...</p></div>',
      onConfirm: async function (el) {
        const ids = checkedIds(el);
        const r = await call("guruResetData", { type: o.type, ids: ids, konfirmasi: el.querySelector("#rsConfirm").value.trim() });
        toast(r.message, "success");
        cacheClear();
        if (o.onDone) await o.onDone(r.data);
      }
    });
    const confirmBtn = m.el.querySelector("[data-confirm]");
    confirmBtn.classList.remove("btn-primary");
    confirmBtn.classList.add("btn-danger");
    confirmBtn.disabled = true;

    function checkedIds(el) {
      return [].slice.call(el.querySelectorAll(".rs-item:checked")).map(function (c) { return c.value; });
    }

    function refresh() {
      const el = m.el;
      const ids = checkedIds(el);
      let total = 0;
      items.forEach(function (p) { if (ids.indexOf(p.id) !== -1) total += p[o.type]; });
      el.querySelector("#rsSummary").textContent = ids.length
        ? total + " " + noun + " dari " + ids.length + " kelas akan dihapus permanen."
        : "Centang minimal satu kelas.";
      const typed = el.querySelector("#rsConfirm").value.trim() === "RESET";
      confirmBtn.disabled = !(ids.length && typed);
      const withData = items.filter(function (p) { return p[o.type] > 0; }).length;
      el.querySelector("#rsAll").checked = withData > 0 && ids.length === withData;
    }

    call("guruGetResetPreview").then(function (r) {
      items = r.data.penugasan;
      const body = m.el.querySelector("#rsBody");
      const withData = items.filter(function (p) { return p[o.type] > 0; });
      if (!withData.length) {
        body.innerHTML = '<p class="muted" style="margin:0">Belum ada ' + noun + ' yang bisa direset pada kelas Anda.</p>';
        return;
      }
      const preset = o.currentIds || [];
      body.innerHTML =
        '<div class="reset-warning"><strong>Tindakan ini tidak dapat dibatalkan.</strong> Semua ' + noun + " beserta " + child +
        " pada kelas yang dicentang akan dihapus permanen. Gunakan saat pergantian semester, dan unduh PDF rekap lebih dulu bila masih diperlukan.</div>" +
        '<div class="reset-list">' + items.map(function (p) {
          const n = p[o.type];
          return '<label class="check-row reset-row' + (n ? "" : " off") + '"><input type="checkbox" class="rs-item" value="' + esc(p.id) + '"' +
            (n ? "" : " disabled") + (n && preset.indexOf(p.id) !== -1 ? " checked" : "") + "><span><strong>" + esc(p.kelas) + " - " + esc(p.mapel) + "</strong>" +
            "<small>" + esc(p.tahun + " " + p.semester) + " | " + (n ? n + " " + noun : "belum ada " + noun) + "</small></span></label>";
        }).join("") + "</div>" +
        '<label class="check-row" style="margin:12px 0"><input type="checkbox" id="rsAll"> <span>Pilih semua kelas yang berisi ' + noun + "</span></label>" +
        '<p class="reset-summary" id="rsSummary"></p>' +
        '<div class="form-group" style="margin:0"><label for="rsConfirm">Ketik <strong>RESET</strong> untuk melanjutkan</label>' +
        '<input id="rsConfirm" type="text" autocomplete="off" autocapitalize="characters" placeholder="RESET"></div>';
      m.el.addEventListener("input", function (e) { if (e.target.id === "rsConfirm") refresh(); });
      m.el.addEventListener("change", function (e) {
        if (e.target.id === "rsAll") {
          m.el.querySelectorAll(".rs-item:not(:disabled)").forEach(function (c) { c.checked = e.target.checked; });
        }
        if (e.target.id === "rsAll" || e.target.classList.contains("rs-item")) refresh();
      });
      refresh();
    }).catch(function (e) {
      m.el.querySelector("#rsBody").innerHTML = '<p class="form-error" style="margin:0">' + esc(e.message) + "</p>";
    });
  }

  // Nama sekolah yang tercetak di semua laporan PDF
  const SCHOOL_NAME = "SMKN 1 Glagah";

  function slug(v) { return String(v).replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, ""); }

  return {
    SCHOOL_NAME: SCHOOL_NAME, slug: slug,
    resetDialog: resetDialog, loadScript: loadScript, ensurePdfLibs: ensurePdfLibs, ensureXlsx: ensureXlsx, idle: idle,
    swr: swr, cacheGet: cacheGet, cacheSet: cacheSet, cacheClear: cacheClear,
    todayIso: todayIso, addDaysIso: addDaysIso, formatDateId: formatDateId, isoDate: isoDate,
    esc: esc, norm: norm, unique: unique, toast: toast, call: call, copyText: copyText,
    openModal: openModal, fieldHtml: fieldHtml, readForm: readForm, datalistHtml: datalistHtml,
    formModal: formModal, confirmModal: confirmModal, askDelete: askDelete
  };
})();