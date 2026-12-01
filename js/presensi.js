/**
 * PRESENSI & JURNAL
 * Untuk guru dan admin (admin juga mengajar).
 * Memilih kelas yang diampu, mengisi jurnal + kehadiran, mengedit/menghapus
 * jurnal, dan mengunduh rekap dalam bentuk PDF.
 */
(function () {
  "use strict";

  const session = Auth.requireLogin();
  if (!session) return;

  const { esc, toast, call, askDelete, todayIso, addDaysIso, formatDateId, isoDate } = UI;

  const SCHOOL_NAME = "SMKN 1 Glagah";
  const STATUS = [
    { v: "H", label: "Hadir" },
    { v: "I", label: "Izin" },
    { v: "S", label: "Sakit" },
    { v: "A", label: "Alpha" }
  ];

  const root = PKLLayout.mount({
    active: "presensi",
    title: "Presensi & Jurnal",
    subtitle: "Catat kehadiran siswa dan topik pembelajaran"
  });

  const state = { penugasan: [], current: null, siswa: [], status: {}, editingId: "", rekap: null };
  const $ = function (id) { return document.getElementById(id); };

  root.innerHTML =
    '<div class="stack">' +
      '<div class="dashboard-card admin-page">' +
        '<div class="dashboard-card-header"><div class="card-heading"><h2>Kelas yang diampu</h2>' +
        "<p>Pilih kelas dan mata pelajaran untuk mengisi jurnal.</p></div></div>" +
        '<div class="dashboard-card-body">' +
          '<div class="form-group" style="margin:0"><label for="selPenugasan">Kelas dan mata pelajaran</label>' +
          '<select id="selPenugasan"></select></div>' +
          '<p class="muted hidden" id="noPenugasan" style="margin:14px 0 0">Anda belum memiliki penugasan aktif. Minta admin menambahkannya di menu Penugasan Guru.</p>' +
        "</div></div>" +
      '<div id="workArea" class="stack hidden">' +
        '<div class="dashboard-card admin-page" id="formCard">' +
          '<div class="dashboard-card-header"><div class="card-heading"><h2 id="formTitle">Jurnal baru</h2>' +
          "<p>Kehadiran siswa otomatis Hadir; ubah hanya yang tidak hadir.</p></div></div>" +
          '<div class="dashboard-card-body">' +
            '<div class="edit-banner hidden" id="editBanner"><span id="editText"></span>' +
            '<button type="button" class="btn btn-secondary" id="btnCancelEdit">Batal edit</button></div>' +
            '<div class="journal-grid">' +
              '<div class="form-group"><label for="inpTanggal">Tanggal</label><input type="date" id="inpTanggal"></div>' +
              '<div class="form-group"><label for="inpJP">Jumlah JP</label><input type="number" id="inpJP" min="1" max="12" step="1" value="2"></div>' +
            "</div>" +
            '<div class="form-group"><label for="inpTopik">Topik pembelajaran</label>' +
            '<textarea id="inpTopik" rows="2" maxlength="300" placeholder="Contoh: Pemrograman PLC dasar dengan ladder diagram"></textarea></div>' +
            '<div class="presence-head"><strong>Kehadiran siswa</strong><div class="presence-summary" id="presenceSummary"></div>' +
            '<button type="button" class="btn btn-secondary" id="btnAllHadir">Semua hadir</button></div>' +
            '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr><th>No</th><th>NIS</th><th>Nama</th><th>Kehadiran</th></tr></thead>' +
            '<tbody id="presenceBody"></tbody></table></div>' +
            '<p class="form-error hidden" id="formError"></p>' +
            '<div class="import-actions"><button type="button" class="btn btn-primary" id="btnSaveJurnal">Simpan jurnal</button></div>' +
          "</div></div>" +
        '<div class="dashboard-card admin-page">' +
          '<div class="dashboard-card-header"><div class="card-heading"><h2>Rekap jurnal</h2><p id="rekapSub">Memuat...</p></div>' +
          '<button type="button" class="btn btn-secondary" id="btnPdf"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button></div>' +
          '<div class="dashboard-card-body">' +
            '<div class="toolbar">' +
              '<label class="inline-field">Dari <input type="date" id="fltDari"></label>' +
              '<label class="inline-field">Sampai <input type="date" id="fltSampai"></label>' +
              '<button type="button" class="btn btn-secondary" id="btnFilter">Tampilkan</button>' +
              '<button type="button" class="btn btn-secondary" id="btnAllDates">Semua tanggal</button>' +
            "</div>" +
            '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr>' +
              "<th>No</th><th>Tanggal</th><th>Topik pembelajaran</th><th>JP</th><th>H</th><th>I</th><th>S</th><th>A</th><th>Aksi</th></tr></thead>" +
              '<tbody id="rekapBody"></tbody><tfoot id="rekapFoot"></tfoot></table></div>' +
            '<p class="field-hint" style="margin-top:10px">H = Hadir, I = Izin, S = Sakit, A = Alpha. Angka adalah jumlah siswa pada pertemuan tersebut.</p>' +
          "</div></div>" +
      "</div>" +
    "</div>";

  /* ---------- tampilan ---------- */
  function monthRange() {
    const now = new Date();
    return {
      dari: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
      sampai: isoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
    };
  }

  function counts() {
    const c = { H: 0, I: 0, S: 0, A: 0 };
    state.siswa.forEach(function (s) { c[state.status[s.nis] || "H"]++; });
    return c;
  }

  function drawSummary() {
    const c = counts();
    $("presenceSummary").innerHTML = STATUS.map(function (st) {
      return '<span class="chip ' + st.v + '">' + st.label + " " + c[st.v] + "</span>";
    }).join("");
  }

  function drawPresence() {
    const body = $("presenceBody");
    if (!state.siswa.length) {
      body.innerHTML = '<tr><td colspan="4" class="empty-row">Kelas ini belum memiliki siswa. Minta admin mengimport data siswa.</td></tr>';
      $("btnSaveJurnal").disabled = true;
      drawSummary();
      return;
    }
    $("btnSaveJurnal").disabled = false;
    body.innerHTML = state.siswa.map(function (s, i) {
      const cur = state.status[s.nis] || "H";
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(s.nis) + "</td><td><strong>" + esc(s.nama) + "</strong></td><td>" +
        '<div class="seg-group" role="radiogroup" aria-label="Kehadiran ' + esc(s.nama) + '">' +
        STATUS.map(function (st) {
          return '<label class="seg seg-' + st.v + '"><input type="radio" name="st' + i + '" value="' + st.v + '" data-nis="' + esc(s.nis) + '"' +
            (cur === st.v ? " checked" : "") + "><span>" + st.label + "</span></label>";
        }).join("") + "</div></td></tr>";
    }).join("");
    drawSummary();
  }

  function showError(message) {
    $("formError").textContent = message;
    $("formError").classList.toggle("hidden", !message);
  }

  function resetForm(keepDate) {
    state.editingId = "";
    state.status = {};
    $("inpTopik").value = "";
    if (!keepDate) { $("inpTanggal").value = todayIso(); $("inpJP").value = "2"; }
    $("formTitle").textContent = "Jurnal baru";
    $("btnSaveJurnal").textContent = "Simpan jurnal";
    $("editBanner").classList.add("hidden");
    showError("");
    drawPresence();
  }

  /* ---------- data ---------- */
  function label(p) { return p.kelas + (p.jurusan ? " - " + p.jurusan : "") + " | " + p.mapel + " (" + p.tahun + " " + p.semester + ")"; }

  async function loadPenugasan() {
    const r = await call("guruGetPenugasan");
    state.penugasan = r.data.penugasan;
    const sel = $("selPenugasan");
    if (!state.penugasan.length) {
      sel.innerHTML = "";
      sel.disabled = true;
      $("noPenugasan").classList.remove("hidden");
      return;
    }
    state.penugasan.sort(function (a, b) { return a.kelas.localeCompare(b.kelas, "id", { numeric: true }) || a.mapel.localeCompare(b.mapel, "id"); });
    sel.innerHTML = state.penugasan.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(label(p)) + "</option>"; }).join("");
    const last = sessionStorage.getItem("last_penugasan");
    if (last && state.penugasan.some(function (p) { return p.id === last; })) sel.value = last;
    await selectPenugasan(sel.value);
  }

  async function selectPenugasan(id) {
    state.current = state.penugasan.filter(function (p) { return p.id === id; })[0];
    if (!state.current) return;
    sessionStorage.setItem("last_penugasan", id);
    $("workArea").classList.remove("hidden");
    const r = await call("guruGetSiswaKelas", { idPenugasan: id });
    state.siswa = r.data.siswa;
    resetForm(false);
    const range = monthRange();
    $("fltDari").value = range.dari;
    $("fltSampai").value = range.sampai;
    await loadRekap();
  }

  function periodLabel() {
    const d = $("fltDari").value, s = $("fltSampai").value;
    if (!d && !s) return "Semua tanggal";
    return (d ? formatDateId(d, true) : "awal") + " s.d. " + (s ? formatDateId(s, true) : "sekarang");
  }

  async function loadRekap() {
    $("rekapBody").innerHTML = '<tr><td colspan="9" class="empty-row">Memuat data...</td></tr>';
    try {
      const r = await call("guruGetJurnal", { idPenugasan: state.current.id, dari: $("fltDari").value, sampai: $("fltSampai").value });
      state.rekap = r.data;
      drawRekap();
    } catch (e) {
      $("rekapBody").innerHTML = '<tr><td colspan="9" class="empty-row">' + esc(e.message) + "</td></tr>";
    }
  }

  function drawRekap() {
    const d = state.rekap;
    $("rekapSub").textContent = periodLabel() + " - " + d.jurnal.length + " pertemuan, total " + d.totalJP + " JP";
    $("rekapBody").innerHTML = d.jurnal.length
      ? d.jurnal.map(function (j, i) {
          return "<tr><td>" + (i + 1) + "</td><td>" + esc(formatDateId(j.tanggal, true)) + '</td><td class="desc-cell">' + esc(j.topik) + "</td><td>" + j.jp +
            "</td><td>" + j.H + "</td><td>" + j.I + "</td><td>" + j.S + "</td><td>" + j.A + '</td><td><div class="table-actions">' +
            '<button type="button" class="table-action" data-act="edit" data-id="' + esc(j.id) + '" title="Ubah jurnal" aria-label="Ubah jurnal"><i class="fa-solid fa-pen"></i></button>' +
            '<button type="button" class="table-action danger" data-act="delete" data-id="' + esc(j.id) + '" title="Hapus jurnal" aria-label="Hapus jurnal"><i class="fa-solid fa-trash"></i></button>' +
            "</div></td></tr>";
        }).join("")
      : '<tr><td colspan="9" class="empty-row">Belum ada jurnal pada periode ini.</td></tr>';
    const sum = { H: 0, I: 0, S: 0, A: 0 };
    d.jurnal.forEach(function (j) { STATUS.forEach(function (st) { sum[st.v] += j[st.v]; }); });
    $("rekapFoot").innerHTML = d.jurnal.length
      ? '<tr><td colspan="3">Total</td><td>' + d.totalJP + "</td><td>" + sum.H + "</td><td>" + sum.I + "</td><td>" + sum.S + "</td><td>" + sum.A + "</td><td></td></tr>"
      : "";
  }

  /* ---------- simpan / edit / hapus ---------- */
  async function saveJurnal() {
    showError("");
    const tanggal = $("inpTanggal").value;
    const topik = $("inpTopik").value.trim();
    const jp = Number($("inpJP").value);
    if (!tanggal) return showError("Tanggal wajib diisi.");
    if (!topik) return showError("Topik pembelajaran wajib diisi.");
    if (!Number.isInteger(jp) || jp < 1 || jp > 12) return showError("JP harus bilangan bulat 1 sampai 12.");

    const btn = $("btnSaveJurnal");
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
    try {
      const r = await call("guruSaveJurnal", {
        id: state.editingId,
        idPenugasan: state.current.id,
        tanggal: tanggal,
        topik: topik,
        jp: jp,
        presensi: state.siswa.map(function (s) { return { nis: s.nis, status: state.status[s.nis] || "H" }; })
      });
      toast(r.message, "success");
      resetForm(true);
      await loadRekap();
    } catch (e) {
      showError(e.message);
    } finally {
      btn.disabled = !state.siswa.length;
      btn.textContent = state.editingId ? "Simpan perubahan" : "Simpan jurnal";
    }
  }

  async function startEdit(id) {
    try {
      const r = await call("guruGetJurnalDetail", { id: id });
      const j = r.data.jurnal;
      state.editingId = id;
      state.status = {};
      r.data.presensi.forEach(function (p) { state.status[p.nis] = p.status; });
      $("inpTanggal").value = j.tanggal;
      $("inpJP").value = j.jp;
      $("inpTopik").value = j.topik;
      $("formTitle").textContent = "Ubah jurnal";
      $("editText").textContent = "Mengubah jurnal tanggal " + formatDateId(j.tanggal, true) + ". Perubahan menggantikan data sebelumnya.";
      $("editBanner").classList.remove("hidden");
      $("btnSaveJurnal").textContent = "Simpan perubahan";
      showError("");
      drawPresence();
      $("formCard").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      toast(e.message, "error");
    }
  }

  /* ---------- PDF ---------- */
  function slug(v) { return String(v).replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, ""); }

  function buildPdf(JsPDF, d) {
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const p = d.penugasan;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("REKAP JURNAL PEMBELAJARAN DAN PRESENSI SISWA", pw / 2, 14, { align: "center" });
    doc.setFontSize(11);
    doc.text(SCHOOL_NAME.toUpperCase(), pw / 2, 20, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const info = [
      ["Guru", d.guru],
      ["Mata pelajaran", p.mapel],
      ["Kelas", p.kelas + (p.jurusan ? " - " + p.jurusan : "")],
      ["Tahun pelajaran", p.tahun + " " + p.semester],
      ["Periode", d.periode]
    ];
    info.forEach(function (row, i) {
      doc.text(row[0], 14, 30 + i * 5.5);
      doc.text(": " + row[1], 48, 30 + i * 5.5);
    });

    const sum = { jp: 0, H: 0, I: 0, S: 0, A: 0 };
    d.jurnal.forEach(function (j) { sum.jp += j.jp; sum.H += j.H; sum.I += j.I; sum.S += j.S; sum.A += j.A; });

    const head = { fillColor: [30, 58, 95], textColor: 255, fontStyle: "bold" };
    doc.autoTable({
      startY: 30 + info.length * 5.5 + 2,
      head: [["No", "Tanggal", "Topik pembelajaran", "JP", "H", "I", "S", "A"]],
      body: d.jurnal.map(function (j, i) { return [i + 1, formatDateId(j.tanggal, true), j.topik, j.jp, j.H, j.I, j.S, j.A]; }),
      foot: [["", "", "Total", sum.jp, sum.H, sum.I, sum.S, sum.A]],
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 2, valign: "middle" },
      headStyles: head,
      footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 12, halign: "center" }, 1: { cellWidth: 36 },
        3: { cellWidth: 14, halign: "center" }, 4: { cellWidth: 14, halign: "center" },
        5: { cellWidth: 14, halign: "center" }, 6: { cellWidth: 14, halign: "center" }, 7: { cellWidth: 14, halign: "center" }
      },
      showFoot: "lastPage",
      margin: { left: 14, right: 14, bottom: 14 }
    });

    doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Rekap kehadiran per siswa", 14, 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(p.mapel + " | " + p.kelas + " | " + d.periode + " | " + d.jurnal.length + " pertemuan", 14, 21.5);

    const pertemuan = d.jurnal.length;
    doc.autoTable({
      startY: 25,
      head: [["No", "NIS", "Nama siswa", "H", "I", "S", "A", "Kehadiran"]],
      body: d.siswa.map(function (s, i) {
        return [i + 1, s.nis, s.nama, s.H, s.I, s.S, s.A, pertemuan ? Math.round((s.H / pertemuan) * 100) + "%" : "-"];
      }),
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 1.8 },
      headStyles: head,
      columnStyles: {
        0: { cellWidth: 12, halign: "center" }, 1: { cellWidth: 30 },
        3: { cellWidth: 14, halign: "center" }, 4: { cellWidth: 14, halign: "center" },
        5: { cellWidth: 14, halign: "center" }, 6: { cellWidth: 14, halign: "center" }, 7: { cellWidth: 24, halign: "center" }
      },
      margin: { left: 14, right: 14, bottom: 14 }
    });

    let y = doc.lastAutoTable.finalY + 12;
    if (y + 34 > ph - 12) { doc.addPage(); y = 24; }
    doc.setFontSize(10);
    doc.text("Guru Mata Pelajaran,", pw - 70, y);
    doc.setFont("helvetica", "bold");
    doc.text(d.guru, pw - 70, y + 24);

    const pages = doc.internal.getNumberOfPages();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.text("Halaman " + i + " dari " + pages, pw - 14, ph - 7, { align: "right" });
    }
    return doc;
  }

  function downloadPdf() {
    if (!state.rekap) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      toast("Pustaka PDF belum termuat. Periksa koneksi internet lalu muat ulang halaman.", "error");
      return;
    }
    try {
      const periode = periodLabel();
      const doc = buildPdf(window.jspdf.jsPDF, {
        guru: session.nama || "",
        penugasan: state.rekap.penugasan,
        periode: periode,
        jurnal: state.rekap.jurnal,
        siswa: state.rekap.siswa
      });
      const p = state.rekap.penugasan;
      doc.save("Jurnal_" + slug(p.mapel) + "_" + slug(p.kelas) + "_" + slug($("fltDari").value || "semua") + ".pdf");
    } catch (e) {
      console.error(e);
      toast("Gagal membuat PDF: " + e.message, "error");
    }
  }

  /* ---------- peristiwa ---------- */
  $("selPenugasan").addEventListener("change", function (e) {
    selectPenugasan(e.target.value).catch(function (err) { toast(err.message, "error"); });
  });
  $("presenceBody").addEventListener("change", function (e) {
    if (e.target.matches('input[type="radio"]')) {
      state.status[e.target.dataset.nis] = e.target.value;
      drawSummary();
    }
  });
  $("btnAllHadir").addEventListener("click", function () { state.status = {}; drawPresence(); });
  $("btnSaveJurnal").addEventListener("click", saveJurnal);
  $("btnCancelEdit").addEventListener("click", function () { resetForm(true); });
  $("btnFilter").addEventListener("click", loadRekap);
  $("btnAllDates").addEventListener("click", function () { $("fltDari").value = ""; $("fltSampai").value = ""; loadRekap(); });
  $("btnPdf").addEventListener("click", downloadPdf);
  $("rekapBody").addEventListener("click", function (e) {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const j = state.rekap.jurnal.filter(function (x) { return x.id === b.dataset.id; })[0];
    if (b.dataset.act === "edit") return startEdit(b.dataset.id);
    askDelete({
      what: "jurnal",
      name: formatDateId(j.tanggal, true) + " - " + j.topik,
      action: "guruDeleteJurnal",
      payload: { id: j.id },
      done: function () { if (state.editingId === j.id) resetForm(true); loadRekap(); }
    });
  });

  loadPenugasan().catch(function (e) { toast(e.message, "error"); });
})();