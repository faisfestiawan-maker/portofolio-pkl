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

  // Nama sekolah yang tercetak di semua laporan PDF
  const SCHOOL_NAME = "SMKN 1 Glagah";

  function slug(v) { return String(v).replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, ""); }

  return {
    SCHOOL_NAME: SCHOOL_NAME, slug: slug,
    todayIso: todayIso, addDaysIso: addDaysIso, formatDateId: formatDateId, isoDate: isoDate,
    esc: esc, norm: norm, unique: unique, toast: toast, call: call, copyText: copyText,
    openModal: openModal, fieldHtml: fieldHtml, readForm: readForm, datalistHtml: datalistHtml,
    formModal: formModal, confirmModal: confirmModal, askDelete: askDelete
  };
})();