/**
 * ADMIN
 * Halaman admin: Kelas, Siswa (import Excel), Guru (reset password),
 * Mata Pelajaran, dan Penugasan Guru.
 * Halaman dipilih lewat atribut <body data-page="...">.
 */
(function () {
  "use strict";

  const page = document.body.dataset.page;
  const session = Auth.requireAdmin();
  if (!session) return;

  const PAGES = {
    kelas: { title: "Data Kelas", subtitle: "Kelas yang dipakai untuk siswa dan penugasan guru" },
    siswa: { title: "Data Siswa", subtitle: "Import dari Excel dan kelola NIS untuk login siswa" },
    guru: { title: "Data Guru", subtitle: "Akun guru dan reset password" },
    mapel: { title: "Mata Pelajaran", subtitle: "Daftar mata pelajaran yang diajarkan" },
    penugasan: { title: "Penugasan Guru", subtitle: "Guru, mata pelajaran, dan kelas yang diampu" }
  };
  const meta = PAGES[page];
  if (!meta) return;

  const root = PKLLayout.mount({ active: page, title: meta.title, subtitle: meta.subtitle });

  const { esc, norm, unique, toast, call, copyText, openModal, fieldHtml, readForm, datalistHtml, formModal, confirmModal, askDelete, swr, cacheSet, ensureXlsx, idle } = UI;

  /* =========================================================
     UTILITAS
  ========================================================= */
  async function loadMaster() {
    const r = await call("adminGetMasterData");
    return r.data;
  }

  function badge(status) {
    const s = norm(status);
    return '<span class="status-badge ' + (s === "aktif" ? "success" : "warning") + '">' + esc(status || "-") + "</span>";
  }

  /* =========================================================
     MODAL & FORM
  ========================================================= */
  /** Pilihan status; nilai lama yang tidak standar ikut ditampilkan agar tidak tertimpa diam-diam. */
  function statusField(row) {
    const opts = [{ value: "Aktif", label: "Aktif" }, { value: "Non Aktif", label: "Non Aktif" }];
    const cur = row && row.status ? String(row.status).trim() : "";
    if (cur && !opts.some(function (o) { return norm(o.value) === norm(cur); })) opts.push({ value: cur, label: cur });
    return { name: "status", label: "Status", type: "select", value: cur || "Aktif", options: opts };
  }

  const DELETE_ACTION = { act: "delete", icon: "fa-trash", title: "Hapus", danger: true };

  function showCredential(o) {
    const m = openModal({
      title: o.title,
      hideFooter: true,
      width: 480,
      body:
        '<p class="muted">Salin lalu kirimkan kepada <strong>' + esc(o.nama) + "</strong>. " +
        "Password ini hanya tampil sekali dan di spreadsheet tersimpan sebagai hash.</p>" +
        '<div class="credential">' +
          "<div><span>Email</span><code>" + esc(o.email) + "</code></div>" +
          "<div><span>Password baru</span><code>" + esc(o.password) + "</code></div>" +
        "</div>" +
        '<div class="credential-actions">' +
          '<button type="button" class="btn btn-primary" data-copy="pass"><i class="fa-regular fa-copy"></i> Salin password</button>' +
          '<button type="button" class="btn btn-secondary" data-copy="all">Salin email dan password</button>' +
          '<button type="button" class="btn btn-secondary" data-close>Selesai</button>' +
        "</div>"
    });
    m.el.querySelectorAll("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        const text = b.dataset.copy === "pass"
          ? o.password
          : "Akun " + (typeof Brand !== "undefined" ? Brand.nameSchool : "SIAKAD") + "\nNama: " + o.nama + "\nEmail: " + o.email + "\nPassword: " + o.password;
        copyText(text).then(
          function () { toast("Tersalin ke clipboard.", "success"); },
          function () { toast("Gagal menyalin. Salin manual dari kotak di atas.", "error"); }
        );
      });
    });
  }

  /* =========================================================
     HALAMAN DAFTAR GENERIK
  ========================================================= */
  /* =========================================================
     HAPUS MASSAL (PENANDA CENTANG)
  ========================================================= */
  function showFailures(what, failed) {
    openModal({
      title: "Sebagian " + what + " tidak dapat dihapus",
      hideFooter: true,
      width: 560,
      body:
        '<p class="muted">Data berikut dilewati agar riwayat tidak rusak. Ubah statusnya menjadi Non Aktif bila sudah tidak dipakai.</p>' +
        '<div class="mini-table-wrap"><table class="mini-table"><thead><tr><th>Data</th><th>Alasan</th></tr></thead><tbody>' +
        failed.map(function (f) { return "<tr><td>" + esc(f.name) + "</td><td>" + esc(f.message) + "</td></tr>"; }).join("") +
        '</tbody></table></div><div class="credential-actions" style="margin-top:14px"><button type="button" class="btn btn-secondary" data-close>Tutup</button></div>'
    });
  }

  function bulkDelete(o) {
    const n = o.items.length;
    const preview = o.items.slice(0, 5).map(function (i) { return esc(i.name); }).join(", ") + (n > 5 ? ", dan " + (n - 5) + " lainnya" : "");
    confirmModal(
      "Hapus " + n + " " + o.what,
      "Hapus <strong>" + n + " " + esc(o.what) + "</strong> yang dipilih (" + preview + ")? Tindakan ini tidak dapat dibatalkan.",
      "Hapus " + n,
      async function () {
        let deleted = 0;
        let failed = [];
        try {
          for (let i = 0; i < o.items.length; i += 300) {
            const ids = o.items.slice(i, i + 300).map(function (x) { return x.id; });
            const r = await call("adminDeleteMany", { type: o.type, ids: ids });
            deleted += r.data.deleted;
            failed = failed.concat(r.data.failed);
          }
        } finally {
          if (deleted) toast(deleted + " data dihapus" + (failed.length ? ", " + failed.length + " dilewati." : "."), failed.length ? "info" : "success");
          o.done();
        }
        if (failed.length) showFailures(o.what, failed);
      },
      true
    );
  }

  function bulkBarHtml() {
    return '<div class="bulk-bar hidden" id="bulkBar"><span id="bulkCount"></span>' +
      '<button type="button" class="btn btn-danger" id="btnBulkDelete"><i class="fa-solid fa-trash"></i> Hapus terpilih</button>' +
      '<button type="button" class="btn btn-secondary" id="btnBulkClear">Batal pilih</button></div>';
  }

  function createSelection(onChange) {
    const chosen = {};
    return {
      has: function (id) { return Object.prototype.hasOwnProperty.call(chosen, id); },
      set: function (id, name, on) { if (on) chosen[id] = name; else delete chosen[id]; onChange(); },
      clear: function () { Object.keys(chosen).forEach(function (k) { delete chosen[k]; }); onChange(); },
      prune: function (valid) { Object.keys(chosen).forEach(function (k) { if (!valid[k]) delete chosen[k]; }); onChange(); },
      items: function () { return Object.keys(chosen).map(function (id) { return { id: id, name: chosen[id] }; }); },
      count: function () { return Object.keys(chosen).length; }
    };
  }

  function listPage(cfg) {
    const bulk = cfg.bulk || null;
    root.innerHTML =
      '<div class="dashboard-card admin-page">' +
        '<div class="dashboard-card-header"><div class="card-heading"><h2>' + esc(cfg.heading) + "</h2><p>" + esc(cfg.description) + "</p></div>" +
        '<button type="button" class="btn btn-primary" id="btnAdd"><i class="fa-solid fa-plus"></i> ' + esc(cfg.addLabel) + "</button></div>" +
        '<div class="dashboard-card-body">' +
          '<div class="toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input id="searchBox" type="text" placeholder="Cari..."></div></div>' +
          (bulk ? bulkBarHtml() : "") +
          '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr>' +
            (bulk ? '<th class="check-col"><input type="checkbox" id="checkAll" aria-label="Pilih semua"></th>' : "") + "<th>No</th>" +
            cfg.columns.map(function (c) { return "<th>" + esc(c.label) + "</th>"; }).join("") + "<th>Aksi</th></tr></thead>" +
          '<tbody id="listBody"></tbody></table></div>' +
        "</div></div>";

    const body = document.getElementById("listBody");
    const search = document.getElementById("searchBox");
    const span = cfg.columns.length + 2 + (bulk ? 1 : 0);
    let rows = [];
    let view = [];

    function selectable(r) { return bulk && (!bulk.canSelect || bulk.canSelect(r)); }

    const selection = createSelection(function () { refreshBulk(); });

    function refreshBulk() {
      if (!bulk) return;
      const n = selection.count();
      document.getElementById("bulkBar").classList.toggle("hidden", n === 0);
      document.getElementById("bulkCount").textContent = n + " dipilih";
      const sel = view.filter(selectable);
      const inView = sel.filter(function (r) { return selection.has(String(bulk.id(r))); }).length;
      const all = document.getElementById("checkAll");
      all.checked = sel.length > 0 && inView === sel.length;
      all.indeterminate = inView > 0 && inView < sel.length;
    }

    function actionsFor(r, i) {
      const acts = [{ act: "edit", icon: "fa-pen", title: "Ubah" }].concat(cfg.extraActions ? cfg.extraActions(r) : []);
      return acts.map(function (a) {
        return '<button type="button" class="table-action' + (a.danger ? " danger" : "") + '" data-act="' + a.act + '" data-i="' + i + '" title="' + esc(a.title) + '" aria-label="' + esc(a.title) + '"><i class="fa-solid ' + a.icon + '"></i></button>';
      }).join("");
    }

    function draw() {
      const q = norm(search.value);
      view = rows.filter(function (r) { return !q || norm(cfg.searchText(r)).indexOf(q) !== -1; });
      body.innerHTML = view.length
        ? view.map(function (r, i) {
            const on = bulk && selectable(r) && selection.has(String(bulk.id(r)));
            return "<tr" + (on ? ' class="selected"' : "") + ">" +
              (bulk ? '<td class="check-col">' + (selectable(r) ? '<input type="checkbox" class="row-check" data-i="' + i + '"' + (on ? " checked" : "") + ' aria-label="Pilih baris ' + (i + 1) + '">' : "") + "</td>" : "") +
              "<td>" + (i + 1) + "</td>" +
              cfg.columns.map(function (c) { return "<td>" + c.render(r) + "</td>"; }).join("") +
              '<td><div class="table-actions">' + actionsFor(r, i) + "</div></td></tr>";
          }).join("")
        : '<tr><td colspan="' + span + '" class="empty-row">' + (rows.length ? "Tidak ada hasil." : "Belum ada data.") + "</td></tr>";
      refreshBulk();
    }

    function apply(data) {
      rows = data;
      if (bulk) {
        const valid = {};
        rows.forEach(function (r) { valid[String(bulk.id(r))] = true; });
        selection.prune(valid);
      }
      draw();
    }

    function showError(e) {
      body.innerHTML = '<tr><td colspan="' + span + '" class="empty-row">' + esc(e.message) + "</td></tr>";
    }

    /** Muat data terbaru (dipakai setelah ada perubahan). */
    async function reload() {
      body.innerHTML = '<tr><td colspan="' + span + '" class="empty-row">Memuat data...</td></tr>';
      try {
        const data = await cfg.load();
        if (cfg.cacheKey) cacheSet(cfg.cacheKey, data);
        apply(data);
      } catch (e) { showError(e); }
    }

    /** Pembukaan halaman: tampilkan data tersimpan dulu bila ada, lalu perbarui. */
    function firstLoad() {
      body.innerHTML = '<tr><td colspan="' + span + '" class="empty-row">Memuat data...</td></tr>';
      if (!cfg.cacheKey) return reload();
      return swr(cfg.cacheKey, cfg.load, function (data) { apply(data); }).catch(showError);
    }

    search.addEventListener("input", draw);
    document.getElementById("btnAdd").addEventListener("click", function () { cfg.onAdd(reload); });
    body.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      cfg.onAction(btn.dataset.act, view[Number(btn.dataset.i)], reload);
    });

    if (bulk) {
      body.addEventListener("change", function (e) {
        const box = e.target.closest(".row-check");
        if (!box) return;
        const r = view[Number(box.dataset.i)];
        selection.set(String(bulk.id(r)), bulk.name(r), box.checked);
        box.closest("tr").classList.toggle("selected", box.checked);
      });
      document.getElementById("checkAll").addEventListener("change", function (e) {
        const on = e.target.checked; // simpan dulu: refreshBulk mengubah kotak ini selama perulangan
        view.filter(selectable).forEach(function (r) { selection.set(String(bulk.id(r)), bulk.name(r), on); });
        draw();
      });
      document.getElementById("btnBulkClear").addEventListener("click", function () { selection.clear(); draw(); });
      document.getElementById("btnBulkDelete").addEventListener("click", function () {
        bulkDelete({ type: bulk.type, what: bulk.what, items: selection.items(), done: function () { selection.clear(); reload(); } });
      });
    }

    firstLoad();
    return { reload: reload };
  }

  /* =========================================================
     KELAS
  ========================================================= */
  function pageKelas() {
    let master = { kelas: [], mapel: [], guru: [] };

    function openForm(row, reload) {
      const jurusan = unique(master.kelas.map(function (k) { return k.jurusan; }));
      formModal({
        title: row ? "Ubah Kelas" : "Tambah Kelas",
        datalists: datalistHtml("dlJurusan", jurusan),
        fields: [
          { name: "nama", label: "Nama kelas", value: row && row.nama, placeholder: "Contoh: XI ELKA 1", required: true },
          { name: "jurusan", label: "Jurusan", value: row && row.jurusan, placeholder: "Contoh: Teknik Elektronika", list: "dlJurusan", required: true }
        ].concat(row ? [statusField(row)] : []),
        submit: async function (v) {
          const r = await call("adminSaveKelas", { id: row ? row.id : "", nama: v.nama, jurusan: v.jurusan, status: v.status || "Aktif" });
          toast(r.message, "success");
          reload();
        }
      });
    }

    listPage({
      heading: "Daftar Kelas",
      description: "Siswa harus terdaftar di kelas yang ada di sini saat diimport.",
      addLabel: "Tambah Kelas",
      columns: [
        { label: "Kelas", render: function (r) { return "<strong>" + esc(r.nama) + "</strong>"; } },
        { label: "Jurusan", render: function (r) { return esc(r.jurusan); } },
        { label: "Status", render: function (r) { return badge(r.status); } }
      ],
      searchText: function (r) { return r.nama + " " + r.jurusan; },
      cacheKey: "list:kelas",
      load: async function () { master = await loadMaster(); return master.kelas; },
      onAdd: function (reload) { openForm(null, reload); },
      onAction: function (act, row, reload) { if (act === "edit") openForm(row, reload); }
    });
  }

  /* =========================================================
     MATA PELAJARAN
  ========================================================= */
  function pageMapel() {
    let master = { kelas: [], mapel: [] };

    function openForm(row, reload) {
      const jurusan = unique(master.kelas.map(function (k) { return k.jurusan; }).concat(master.mapel.map(function (m) { return m.jurusan; })));
      formModal({
        title: row ? "Ubah Mata Pelajaran" : "Tambah Mata Pelajaran",
        datalists: datalistHtml("dlJurusan", jurusan),
        fields: [
          { name: "nama", label: "Nama mata pelajaran", value: row && row.nama, placeholder: "Contoh: Sistem Kendali Elektronik", required: true },
          { name: "jurusan", label: "Jurusan", value: row && row.jurusan, placeholder: "Kosongkan jika untuk semua jurusan", list: "dlJurusan" }
        ].concat(row ? [statusField(row)] : []),
        submit: async function (v) {
          const r = await call("adminSaveMapel", { id: row ? row.id : "", nama: v.nama, jurusan: v.jurusan, status: v.status || "Aktif" });
          toast(r.message, "success");
          reload();
        }
      });
    }

    listPage({
      heading: "Daftar Mata Pelajaran",
      description: "Mata pelajaran yang dapat ditugaskan kepada guru.",
      addLabel: "Tambah Mapel",
      columns: [
        { label: "Mata pelajaran", render: function (r) { return "<strong>" + esc(r.nama) + "</strong>"; } },
        { label: "Jurusan", render: function (r) { return esc(r.jurusan || "Semua jurusan"); } },
        { label: "Status", render: function (r) { return badge(r.status); } }
      ],
      searchText: function (r) { return r.nama + " " + r.jurusan; },
      bulk: { type: "mapel", what: "mata pelajaran", id: function (r) { return r.id; }, name: function (r) { return r.nama; } },
      cacheKey: "list:mapel",
      load: async function () { master = await loadMaster(); return master.mapel; },
      onAdd: function (reload) { openForm(null, reload); },
      extraActions: function () { return [DELETE_ACTION]; },
      onAction: function (act, row, reload) {
        if (act === "edit") return openForm(row, reload);
        if (act === "delete") askDelete({ what: "mata pelajaran", name: row.nama, action: "adminDeleteMapel", payload: { id: row.id }, done: reload });
      }
    });
  }

  /* =========================================================
     GURU
  ========================================================= */
  function pageGuru() {
    let master = { guru: [], kelas: [] };

    function openForm(row, reload) {
      const jurusan = unique(master.guru.map(function (g) { return g.jurusan; }).concat(master.kelas.map(function (k) { return k.jurusan; })));
      formModal({
        title: row ? "Ubah Data Guru" : "Tambah Guru",
        datalists: datalistHtml("dlJurusan", jurusan),
        fields: [
          { name: "nama", label: "Nama guru", value: row && row.nama, placeholder: "Nama lengkap beserta gelar", required: true },
          { name: "email", label: "Email (untuk login)", type: "email", value: row && row.email, placeholder: "nama@sekolah.sch.id", required: true },
          { name: "jurusan", label: "Jurusan", value: row && row.jurusan, list: "dlJurusan", required: true }
        ].concat(row
          ? [statusField(row)]
          : [{ name: "_info", label: "Password", value: "Dibuat otomatis setelah disimpan", readonly: true }]),
        submit: async function (v) {
          const r = await call("adminSaveGuru", { id: row ? row.id : "", nama: v.nama, email: v.email, jurusan: v.jurusan, status: v.status || "Aktif" });
          toast(r.message, "success");
          reload();
          if (r.passwordBaru) {
            showCredential({ title: "Akun guru dibuat", nama: v.nama, email: v.email.toLowerCase(), password: r.passwordBaru });
          }
        }
      });
    }

    listPage({
      heading: "Daftar Guru",
      description: "Password tidak pernah ditampilkan; gunakan tombol reset untuk membuat password baru.",
      addLabel: "Tambah Guru",
      columns: [
        { label: "Nama", render: function (r) { return "<strong>" + esc(r.nama) + "</strong>"; } },
        { label: "Email", render: function (r) { return esc(r.email); } },
        { label: "Jurusan", render: function (r) { return esc(r.jurusan); } },
        { label: "Peran", render: function (r) { return esc(r.role); } },
        { label: "Status", render: function (r) { return badge(r.status); } }
      ],
      searchText: function (r) { return r.nama + " " + r.email + " " + r.jurusan; },
      bulk: { type: "guru", what: "guru", id: function (r) { return r.id; }, name: function (r) { return r.nama; }, canSelect: function (r) { return norm(r.email) !== norm(session.email); } },
      extraActions: function (r) {
        const own = norm(r.email) === norm(session.email);
        return [{ act: "reset", icon: "fa-key", title: "Reset password" }].concat(own ? [] : [DELETE_ACTION]);
      },
      cacheKey: "list:guru",
      load: async function () { master = await loadMaster(); return master.guru; },
      onAdd: function (reload) { openForm(null, reload); },
      onAction: function (act, row, reload) {
        if (act === "edit") return openForm(row, reload);
        if (act === "delete") return askDelete({ what: "guru", name: row.nama, action: "adminDeleteGuru", payload: { id: row.id }, done: reload });
        if (act === "reset") {
          confirmModal(
            "Reset password",
            "Password lama <strong>" + esc(row.nama) + "</strong> tidak akan berlaku lagi dan password baru dibuat otomatis. " +
            (norm(row.email) === norm(session.email) ? "<strong>Ini akun Anda sendiri:</strong> salin password baru sebelum menutup jendela berikutnya, atau Anda tidak bisa login lagi. " : "") + "Lanjutkan?",
            "Reset password",
            async function () {
              const r = await call("adminResetGuruPassword", { id: row.id });
              showCredential({ title: "Password baru", nama: r.data.nama, email: r.data.email, password: r.data.passwordBaru });
            }
          );
        }
      }
    });
  }

  /* =========================================================
     PENUGASAN
  ========================================================= */
  function defaultPeriode() {
    const d = new Date();
    const y = d.getFullYear();
    return d.getMonth() + 1 >= 7
      ? { tahun: y + "/" + (y + 1), semester: "Ganjil" }
      : { tahun: (y - 1) + "/" + y, semester: "Genap" };
  }

  function pagePenugasan() {
    let master = { guru: [], mapel: [], kelas: [], penugasan: [] };

    function kelasLabel(k) { return k.nama + (k.jurusan ? " - " + k.jurusan : ""); }

    function options(list, activeOnly, current, labelFn) {
      return list
        .filter(function (x) { return !activeOnly || norm(x.status) === "aktif" || String(x.id) === String(current); })
        .map(function (x) { return { value: x.id, label: labelFn(x) }; });
    }

    function openForm(row, reload) {
      const guru = options(master.guru, true, row && row.idGuru, function (g) { return g.nama; });
      const mapel = options(master.mapel, true, row && row.idMapel, function (m) { return m.nama; });
      const kelas = options(master.kelas, true, row && row.idKelas, kelasLabel);
      if (!guru.length || !mapel.length || !kelas.length) {
        toast("Lengkapi dulu data guru, mata pelajaran, dan kelas yang aktif.", "error");
        return;
      }
      const periode = defaultPeriode();
      formModal({
        title: row ? "Ubah Penugasan" : "Tambah Penugasan",
        fields: [
          { name: "idGuru", label: "Guru", type: "select", value: row && row.idGuru, options: guru },
          { name: "idMapel", label: "Mata pelajaran", type: "select", value: row && row.idMapel, options: mapel },
          { name: "idKelas", label: "Kelas", type: "select", value: row && row.idKelas, options: kelas },
          { name: "tahunPelajaran", label: "Tahun pelajaran", value: row ? row.tahunPelajaran : periode.tahun, placeholder: "2026/2027", required: true },
          { name: "semester", label: "Semester", type: "select", value: row ? row.semester : periode.semester, options: [{ value: "Ganjil", label: "Ganjil" }, { value: "Genap", label: "Genap" }] }
        ].concat(row ? [statusField(row)] : []),
        submit: async function (v) {
          if (!/^\d{4}\/\d{4}$/.test(v.tahunPelajaran)) throw new Error("Tahun pelajaran harus berformat 2026/2027.");
          const r = await call("adminSavePenugasan", {
            id: row ? row.id : "", idGuru: v.idGuru, idMapel: v.idMapel, idKelas: v.idKelas,
            tahunPelajaran: v.tahunPelajaran, semester: v.semester, status: v.status || "Aktif"
          });
          toast(r.message, "success");
          reload();
        }
      });
    }

    listPage({
      heading: "Daftar Penugasan",
      description: "Contoh: Pak Faisol mengampu Sistem Kendali Elektronik di kelas XI ELKA 1.",
      addLabel: "Tambah Penugasan",
      columns: [
        { label: "Guru", render: function (r) { return "<strong>" + esc(r.guruNama) + "</strong>"; } },
        { label: "Mata pelajaran", render: function (r) { return esc(r.mapelNama); } },
        { label: "Kelas", render: function (r) { return esc(r.kelasNama); } },
        { label: "Periode", render: function (r) { return esc(r.tahunPelajaran + " " + r.semester); } },
        { label: "Status", render: function (r) { return badge(r.status); } }
      ],
      searchText: function (r) { return [r.guruNama, r.mapelNama, r.kelasNama, r.tahunPelajaran, r.semester].join(" "); },
      bulk: { type: "penugasan", what: "penugasan", id: function (r) { return r.id; }, name: function (r) { return r.guruNama + " - " + r.mapelNama + " (" + r.kelasNama + ")"; } },
      cacheKey: "list:penugasan",
      load: async function () {
        master = await loadMaster();
        const byId = function (list) { const m = {}; list.forEach(function (x) { m[String(x.id)] = x; }); return m; };
        const g = byId(master.guru), mp = byId(master.mapel), kl = byId(master.kelas);
        return master.penugasan.map(function (p) {
          return Object.assign({}, p, {
            guruNama: (g[String(p.idGuru)] || {}).nama || "(guru dihapus)",
            mapelNama: (mp[String(p.idMapel)] || {}).nama || "(mapel dihapus)",
            kelasNama: kl[String(p.idKelas)] ? kelasLabel(kl[String(p.idKelas)]) : "(kelas dihapus)"
          });
        });
      },
      onAdd: function (reload) { openForm(null, reload); },
      extraActions: function () { return [DELETE_ACTION]; },
      onAction: function (act, row, reload) {
        if (act === "edit") return openForm(row, reload);
        if (act === "delete") askDelete({ what: "penugasan", name: row.guruNama + " - " + row.mapelNama + " (" + row.kelasNama + ")", action: "adminDeletePenugasan", payload: { id: row.id }, done: reload });
      }
    });
  }

  /* =========================================================
     SISWA + IMPORT EXCEL
  ========================================================= */
  function pageSiswa() {
    const PAGE_SIZE = 50;
    const BATCH_SIZE = 100;
    let kelasList = [];
    let siswa = [];
    let view = [];
    let pageNo = 1;
    let parsedRows = [];
    const selection = createSelection(function () { refreshBulk(); });

    root.innerHTML =
      '<div class="stack">' +
      '<div class="dashboard-card admin-page">' +
        '<div class="dashboard-card-header"><div class="card-heading"><h2>Import Siswa dari Excel</h2>' +
        "<p>NIS yang diimport dipakai siswa untuk login.</p></div>" +
        '<button type="button" class="btn btn-secondary" id="btnTemplate"><i class="fa-solid fa-download"></i> Unduh template</button></div>' +
        '<div class="dashboard-card-body">' +
          '<ol class="import-steps"><li>Pastikan semua kelas sudah ada di menu Kelas.</li>' +
          "<li>Unduh template, lalu isi kolom NIS, Nama, Kelas, dan Jurusan.</li>" +
          "<li>Pilih file yang sudah diisi, periksa pratinjau, lalu klik Import.</li></ol>" +
          '<label class="dropzone" id="dropzone"><i class="fa-solid fa-file-excel"></i>' +
            '<strong id="fileTitle">Pilih file Excel</strong><span id="fileHint">atau seret file .xlsx ke sini</span>' +
            '<input type="file" id="fileInput" accept=".xlsx,.xls,.csv"></label>' +
          '<div class="import-preview" id="importPreview"></div>' +
          '<div class="import-progress" id="importProgress"></div>' +
          '<div id="importResult"></div>' +
        "</div></div>" +
      '<div class="dashboard-card admin-page">' +
        '<div class="dashboard-card-header"><div class="card-heading"><h2>Daftar Siswa</h2><p id="siswaCount">Memuat data...</p></div>' +
        '<div class="header-actions"><button type="button" class="btn btn-secondary" id="btnExport"><i class="fa-solid fa-file-arrow-down"></i> Unduh daftar</button>' +
        '<button type="button" class="btn btn-primary" id="btnAdd"><i class="fa-solid fa-plus"></i> Tambah siswa</button></div></div>' +
        '<div class="dashboard-card-body">' +
          '<div class="toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input id="searchBox" type="text" placeholder="Cari NIS atau nama..."></div>' +
          '<select id="filterKelas" aria-label="Filter kelas"><option value="">Semua kelas</option></select></div>' +
          bulkBarHtml() +
          '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr><th class="check-col"><input type="checkbox" id="checkAll" aria-label="Pilih semua"></th><th>No</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Jurusan</th><th>Aksi</th></tr></thead>' +
          '<tbody id="siswaBody"></tbody></table></div>' +
          '<div class="pager" id="pager"></div>' +
        "</div></div></div>";

    const $ = function (id) { return document.getElementById(id); };

    /* ---------- daftar siswa ---------- */
    function drawList() {
      const q = norm($("searchBox").value);
      const kf = $("filterKelas").value;
      view = siswa.filter(function (s) {
        return (!kf || s.kelas === kf) && (!q || norm(s.nis + " " + s.nama).indexOf(q) !== -1);
      });
      const pages = Math.max(1, Math.ceil(view.length / PAGE_SIZE));
      if (pageNo > pages) pageNo = pages;
      const start = (pageNo - 1) * PAGE_SIZE;
      const slice = view.slice(start, start + PAGE_SIZE);

      $("siswaBody").innerHTML = slice.length
        ? slice.map(function (s, i) {
            const on = selection.has(s.nis);
            return "<tr" + (on ? ' class="selected"' : "") + '><td class="check-col"><input type="checkbox" class="row-check" data-i="' + (start + i) + '"' + (on ? " checked" : "") + ' aria-label="Pilih ' + esc(s.nama) + '"></td><td>' + (start + i + 1) + "</td><td>" + esc(s.nis) + "</td><td><strong>" + esc(s.nama) + "</strong></td><td>" +
              esc(s.kelas) + "</td><td>" + esc(s.jurusan) + '</td><td><div class="table-actions">' +
              '<button type="button" class="table-action" data-act="edit" data-i="' + (start + i) + '" title="Ubah" aria-label="Ubah"><i class="fa-solid fa-pen"></i></button>' +
              '<button type="button" class="table-action danger" data-act="delete" data-i="' + (start + i) + '" title="Hapus" aria-label="Hapus"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
          }).join("")
        : '<tr><td colspan="7" class="empty-row">' + (siswa.length ? "Tidak ada hasil." : "Belum ada siswa. Import dari Excel atau tambah satu per satu.") + "</td></tr>";

      $("siswaCount").textContent = siswa.length + " siswa terdaftar" + (view.length !== siswa.length ? ", " + view.length + " cocok dengan pencarian" : "");
      refreshBulk();
      $("pager").innerHTML = view.length > PAGE_SIZE
        ? "<span>Halaman " + pageNo + " dari " + pages + "</span><div class=\"header-actions\">" +
          '<button type="button" class="btn btn-secondary" data-page="prev"' + (pageNo <= 1 ? " disabled" : "") + ">Sebelumnya</button>" +
          '<button type="button" class="btn btn-secondary" data-page="next"' + (pageNo >= pages ? " disabled" : "") + ">Berikutnya</button></div>"
        : "";
    }

    function refreshBulk() {
      const n = selection.count();
      $("bulkBar").classList.toggle("hidden", n === 0);
      $("bulkCount").textContent = n + " dipilih" + (n > PAGE_SIZE ? " (termasuk halaman lain)" : "");
      const all = $("checkAll");
      const inView = view.filter(function (s) { return selection.has(s.nis); }).length;
      all.checked = view.length > 0 && inView === view.length;
      all.indeterminate = inView > 0 && inView < view.length;
    }

    function applySiswa(d) {
      kelasList = d.kelas;
      siswa = d.siswa.slice().sort(function (a, b) {
        return a.kelas.localeCompare(b.kelas, "id", { numeric: true }) || a.nama.localeCompare(b.nama, "id");
      });
      const current = $("filterKelas").value;
      $("filterKelas").innerHTML = '<option value="">Semua kelas</option>' +
        unique(siswa.map(function (x) { return x.kelas; })).sort(function (a, b) { return a.localeCompare(b, "id", { numeric: true }); })
          .map(function (k) { return '<option value="' + esc(k) + '"' + (k === current ? " selected" : "") + ">" + esc(k) + "</option>"; }).join("");
      const valid = {};
      siswa.forEach(function (x) { valid[x.nis] = true; });
      selection.prune(valid);
      drawList();
    }

    async function fetchSiswa() { return (await call("adminGetSiswa")).data; }

    /** fresh = true setelah ada perubahan (selalu ambil data terbaru); false saat halaman dibuka. */
    async function loadAll(fresh) {
      try {
        if (fresh) {
          const d = await fetchSiswa();
          cacheSet("siswa:all", d);
          applySiswa(d);
        } else {
          await swr("siswa:all", fetchSiswa, applySiswa);
        }
      } catch (e) {
        $("siswaBody").innerHTML = '<tr><td colspan="7" class="empty-row">' + esc(e.message) + "</td></tr>";
        $("siswaCount").textContent = "Gagal memuat data";
      }
    }

    async function openForm(row) {
      if (!kelasList.length) {
        try { kelasList = (await loadMaster()).kelas; } catch (e) { toast("Gagal memuat daftar kelas: " + e.message, "error"); return; }
      }
      const aktif = kelasList.filter(function (k) { return norm(k.status) === "aktif"; });
      if (!aktif.length) { toast("Belum ada kelas aktif. Tambahkan dulu di menu Kelas.", "error"); return; }
      const current = row ? aktif.filter(function (k) { return norm(k.nama) === norm(row.kelas) && norm(k.jurusan) === norm(row.jurusan); })[0] : null;
      formModal({
        title: row ? "Ubah Siswa" : "Tambah Siswa",
        fields: [
          { name: "nis", label: "NIS (dipakai untuk login)", value: row && row.nis, readonly: !!row, required: true, hint: row ? "NIS tidak dapat diubah karena menjadi kunci data portofolio." : "Hanya huruf, angka, titik, atau strip." },
          { name: "nama", label: "Nama siswa", value: row && row.nama, required: true },
          { name: "idKelas", label: "Kelas", type: "select", value: current && current.id, options: aktif.map(function (k) { return { value: k.id, label: k.nama + (k.jurusan ? " - " + k.jurusan : "") }; }) }
        ],
        submit: async function (v) {
          const r = await call("adminSaveSiswa", { mode: row ? "edit" : "add", nis: v.nis, nama: v.nama, idKelas: v.idKelas });
          toast(r.message, "success");
          loadAll(true);
        }
      });
    }

    $("searchBox").addEventListener("input", function () { pageNo = 1; drawList(); });
    $("filterKelas").addEventListener("change", function () { pageNo = 1; drawList(); });
    $("btnAdd").addEventListener("click", function () { openForm(null); });
    $("siswaBody").addEventListener("change", function (e) {
      const box = e.target.closest(".row-check");
      if (!box) return;
      const row = view[Number(box.dataset.i)];
      selection.set(row.nis, row.nama + " (NIS " + row.nis + ")", box.checked);
      box.closest("tr").classList.toggle("selected", box.checked);
    });
    $("checkAll").addEventListener("change", function (e) {
      const on = e.target.checked; // simpan dulu: refreshBulk mengubah kotak ini selama perulangan
      view.forEach(function (row) { selection.set(row.nis, row.nama + " (NIS " + row.nis + ")", on); });
      drawList();
    });
    $("btnBulkClear").addEventListener("click", function () { selection.clear(); drawList(); });
    $("btnBulkDelete").addEventListener("click", function () {
      bulkDelete({ type: "siswa", what: "siswa", items: selection.items(), done: function () { selection.clear(); loadAll(true); } });
    });
    $("siswaBody").addEventListener("click", function (e) {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const row = view[Number(b.dataset.i)];
      if (b.dataset.act === "delete") {
        askDelete({ what: "siswa", name: row.nama + " (NIS " + row.nis + ")", action: "adminDeleteSiswa", payload: { nis: row.nis }, done: loadAll });
      } else {
        openForm(row);
      }
    });
    $("pager").addEventListener("click", function (e) {
      const b = e.target.closest("[data-page]");
      if (!b) return;
      pageNo += b.dataset.page === "next" ? 1 : -1;
      drawList();
    });

    async function xlsxReady() {
      try { await ensureXlsx(); return true; }
      catch (e) { toast(e.message, "error"); return false; }
    }

    $("btnExport").addEventListener("click", async function () {
      if (!(await xlsxReady())) return;
      if (!view.length) { toast("Tidak ada data untuk diunduh.", "error"); return; }
      const aoa = [["NIS", "Nama", "Kelas", "Jurusan"]].concat(view.map(function (s) { return [s.nis, s.nama, s.kelas, s.jurusan]; }));
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = [{ wch: 12 }, { wch: 36 }, { wch: 14 }, { wch: 24 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Siswa");
      XLSX.writeFile(wb, "Daftar_Siswa.xlsx");
    });

    /* ---------- template ---------- */
    $("btnTemplate").addEventListener("click", async function () {
      if (!(await xlsxReady())) return;
      let kelas = kelasList;
      if (!kelas.length) {
        try { kelas = (await loadMaster()).kelas; } catch (e) { toast(e.message, "error"); return; }
      }
      const aktif = kelas.filter(function (k) { return norm(k.status) === "aktif"; });
      const contoh = aktif[0] || { nama: "XI ELKA 1", jurusan: "Teknik Elektronika" };

      const siswaWs = XLSX.utils.aoa_to_sheet([
        ["NIS", "Nama", "Kelas", "Jurusan"],
        ["26001", "Contoh Siswa Satu", contoh.nama, contoh.jurusan],
        ["26002", "Contoh Siswa Dua", contoh.nama, contoh.jurusan]
      ]);
      for (let r = 4; r <= 500; r++) siswaWs["A" + r] = { t: "s", v: "", z: "@" };
      siswaWs["A2"].z = "@"; siswaWs["A3"].z = "@";
      siswaWs["!ref"] = "A1:D500";
      siswaWs["!cols"] = [{ wch: 14 }, { wch: 36 }, { wch: 16 }, { wch: 26 }];

      const kelasWs = XLSX.utils.aoa_to_sheet([["Kelas", "Jurusan"]].concat(aktif.map(function (k) { return [k.nama, k.jurusan]; })));
      kelasWs["!cols"] = [{ wch: 18 }, { wch: 28 }];

      const infoWs = XLSX.utils.aoa_to_sheet([
        ["Petunjuk pengisian"],
        ["1. Isi data siswa pada sheet Siswa mulai baris 2. Hapus dua baris contoh."],
        ["2. NIS harus unik dan akan dipakai siswa untuk login. Biarkan kolom NIS berformat Teks agar angka nol di depan tidak hilang."],
        ["3. Kolom Kelas harus sama persis dengan sheet Daftar Kelas (huruf besar/kecil boleh berbeda)."],
        ["4. Kolom Jurusan boleh dikosongkan jika nama kelas hanya ada di satu jurusan."],
        ["5. Jika NIS sudah terdaftar, nama dan kelas siswa tersebut akan diperbarui."]
      ]);
      infoWs["!cols"] = [{ wch: 110 }];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, siswaWs, "Siswa");
      XLSX.utils.book_append_sheet(wb, kelasWs, "Daftar Kelas");
      XLSX.utils.book_append_sheet(wb, infoWs, "Petunjuk");
      XLSX.writeFile(wb, "Template_Import_Siswa.xlsx");
    });

    /* ---------- baca file ---------- */
    function resetImport() {
      parsedRows = [];
      $("importPreview").innerHTML = "";
      $("importProgress").textContent = "";
      $("importResult").innerHTML = "";
    }

    function pick(rowObj, names) {
      const keys = Object.keys(rowObj);
      for (let i = 0; i < keys.length; i++) {
        if (names.indexOf(norm(keys[i])) !== -1) return String(rowObj[keys[i]] == null ? "" : rowObj[keys[i]]).trim();
      }
      return "";
    }

    async function handleFile(file) {
      resetImport();
      if (!file) return;
      if (!(await xlsxReady())) return;
      $("fileTitle").textContent = file.name;
      $("fileHint").textContent = "Membaca file...";
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheetName = wb.SheetNames.filter(function (n) { return norm(n) === "siswa"; })[0] || wb.SheetNames[0];
        const json = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "", raw: false });
        if (!json.length) throw new Error("File tidak berisi data.");

        const headers = Object.keys(json[0]).map(norm);
        const missing = ["nis", "nama", "kelas"].filter(function (h) { return headers.indexOf(h) === -1; });
        if (missing.length) throw new Error("Kolom wajib tidak ditemukan: " + missing.join(", ") + ". Gunakan template dari tombol Unduh template.");

        parsedRows = [];
        json.forEach(function (r, i) {
          const row = { line: i + 2, nis: pick(r, ["nis"]), nama: pick(r, ["nama"]), kelas: pick(r, ["kelas"]), jurusan: pick(r, ["jurusan"]) };
          if (row.nis || row.nama || row.kelas || row.jurusan) parsedRows.push(row);
        });
        if (!parsedRows.length) throw new Error("Tidak ada baris data yang terisi.");

        $("fileHint").textContent = parsedRows.length + " baris terbaca. Klik Import untuk menyimpan.";
        $("importPreview").innerHTML =
          '<div class="mini-table-wrap"><table class="mini-table"><thead><tr><th>Baris</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Jurusan</th></tr></thead><tbody>' +
          parsedRows.slice(0, 5).map(function (r) {
            return "<tr><td>" + r.line + "</td><td>" + esc(r.nis) + "</td><td>" + esc(r.nama) + "</td><td>" + esc(r.kelas) + "</td><td>" + esc(r.jurusan) + "</td></tr>";
          }).join("") + "</tbody></table></div>" +
          (parsedRows.length > 5 ? '<p class="field-hint">Menampilkan 5 dari ' + parsedRows.length + " baris.</p>" : "") +
          '<div class="import-actions"><button type="button" class="btn btn-primary" id="btnImport"><i class="fa-solid fa-upload"></i> Import ' + parsedRows.length + " siswa</button></div>";
        $("btnImport").addEventListener("click", runImport);
      } catch (e) {
        parsedRows = [];
        $("fileHint").textContent = "atau seret file .xlsx ke sini";
        $("importPreview").innerHTML = '<p class="form-error">' + esc(e.message) + "</p>";
      }
    }

    async function runImport() {
      const btn = $("btnImport");
      btn.disabled = true;
      $("importResult").innerHTML = "";
      let inserted = 0, updated = 0;
      const errors = [];
      let done = 0;
      try {
        for (let i = 0; i < parsedRows.length; i += BATCH_SIZE) {
          const batch = parsedRows.slice(i, i + BATCH_SIZE);
          $("importProgress").textContent = "Mengirim baris " + (i + 1) + " sampai " + (i + batch.length) + " dari " + parsedRows.length + "...";
          const r = await call("adminImportSiswa", { rows: batch });
          inserted += r.data.inserted;
          updated += r.data.updated;
          r.data.errors.forEach(function (e) { errors.push(e); });
          done += batch.length;
        }
        $("importProgress").textContent = "";
      } catch (e) {
        $("importProgress").textContent = "";
        toast("Import berhenti: " + e.message + " (" + done + " baris sudah diproses).", "error");
      }

      $("importResult").innerHTML =
        '<div class="import-summary">' +
          '<span class="status-badge success">' + inserted + " siswa baru</span>" +
          '<span class="status-badge info">' + updated + " diperbarui</span>" +
          '<span class="status-badge ' + (errors.length ? "danger" : "success") + '">' + errors.length + " baris gagal</span></div>" +
        (errors.length
          ? '<div class="mini-table-wrap"><table class="mini-table"><thead><tr><th>Baris</th><th>NIS</th><th>Masalah</th></tr></thead><tbody>' +
            errors.map(function (e) { return "<tr><td>" + esc(e.line) + "</td><td>" + esc(e.nis) + "</td><td>" + esc(e.message) + "</td></tr>"; }).join("") +
            '</tbody></table></div><p class="field-hint">Perbaiki baris di atas pada file Excel lalu import ulang. Baris yang sudah berhasil tidak akan dobel.</p>'
          : "");
      if (inserted || updated) {
        toast("Import selesai: " + inserted + " baru, " + updated + " diperbarui.", "success");
        loadAll(true);
      }
      btn.disabled = false;
    }

    $("fileInput").addEventListener("change", function (e) { handleFile(e.target.files[0]); e.target.value = ""; });
    const dz = $("dropzone");
    ["dragenter", "dragover"].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add("dragover"); }); });
    ["dragleave", "drop"].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove("dragover"); }); });
    dz.addEventListener("drop", function (e) { handleFile(e.dataTransfer.files[0]); });

    loadAll(false);
    idle(function () { ensureXlsx().catch(function () {}); });
  }

  /* =========================================================
     JALANKAN
  ========================================================= */
  ({ kelas: pageKelas, siswa: pageSiswa, guru: pageGuru, mapel: pageMapel, penugasan: pagePenugasan })[page]();
})();