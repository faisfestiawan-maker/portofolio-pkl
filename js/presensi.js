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

  const { esc, toast, call, askDelete, todayIso, addDaysIso, formatDateId, isoDate, SCHOOL_NAME, slug, swr, cacheSet, ensurePdfLibs, idle, resetDialog } = UI;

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
            '<div class="table-wrapper"><table class="data-table admin-table presence-table"><thead><tr><th>No</th><th>NIS</th><th>Nama</th><th>Kehadiran</th></tr></thead>' +
            '<tbody id="presenceBody"></tbody></table></div>' +
            '<p class="form-error hidden" id="formError"></p>' +
            '<div class="import-actions"><button type="button" class="btn btn-primary" id="btnSaveJurnal">Simpan jurnal</button></div>' +
          "</div></div>" +
        '<div class="dashboard-card admin-page">' +
          '<div class="dashboard-card-header"><div class="card-heading"><h2>Rekap jurnal</h2><p id="rekapSub">Memuat...</p></div>' +
          '<div class="header-actions"><button type="button" class="btn btn-secondary" id="btnPdf"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button>' +
          '<button type="button" class="btn btn-danger-outline" id="btnReset"><i class="fa-solid fa-rotate-left"></i> Reset jurnal</button></div></div>' +
          '<div class="dashboard-card-body">' +
            '<div class="toolbar">' +
              '<label class="inline-field">Dari <input type="date" id="fltDari"></label>' +
              '<label class="inline-field">Sampai <input type="date" id="fltSampai"></label>' +
              '<button type="button" class="btn btn-secondary" id="btnFilter">Tampilkan</button>' +
              '<button type="button" class="btn btn-secondary" id="btnAllDates">Semua tanggal</button>' +
            "</div>" +
            '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr>' +
              "<th>Pert. ke</th><th>Tanggal</th><th>Topik pembelajaran</th><th>JP</th><th>H</th><th>I</th><th>S</th><th>A</th><th>Aksi</th></tr></thead>" +
              '<tbody id="rekapBody"></tbody><tfoot id="rekapFoot"></tfoot></table></div>' +
            '<p class="field-hint" style="margin-top:10px">H = Hadir, I = Izin, S = Sakit, A = Alpha. Angka adalah jumlah siswa pada pertemuan tersebut. "Pert. ke" adalah urutan pertemuan sejak awal, sehingga tetap sama walau periode difilter.</p>' +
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

  function pageKey(id) { return "presensi:" + id + ":" + $("fltDari").value + ":" + $("fltSampai").value; }

  async function fetchPage(id) {
    const r = await call("guruGetPresensiPage", { idPenugasan: id, dari: $("fltDari").value, sampai: $("fltSampai").value });
    return r.data;
  }

  /** Menampilkan hasil guruGetPresensiPage (dari cache maupun dari server). */
  function applyPage(d) {
    const sel = $("selPenugasan");
    state.penugasan = d.penugasan;
    if (!d.penugasan.length) {
      sel.innerHTML = "";
      sel.disabled = true;
      $("noPenugasan").classList.remove("hidden");
      return;
    }
    $("noPenugasan").classList.add("hidden");
    sel.disabled = false;
    const options = d.penugasan.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(label(p)) + "</option>"; }).join("");
    if (sel.innerHTML !== options) sel.innerHTML = options;
    sel.value = d.selected;

    const changed = !state.current || state.current.id !== d.selected;
    state.current = d.penugasan.filter(function (p) { return p.id === d.selected; })[0];
    sessionStorage.setItem("last_penugasan", d.selected);
    $("workArea").classList.remove("hidden");
    state.siswa = d.rekap.siswa.map(function (x) { return { nis: x.nis, nama: x.nama }; });
    state.rekap = d.rekap;
    if (changed) resetForm(false); else drawPresence();   // pembaruan di latar belakang tidak menghapus isian guru
    drawRekap();
  }

  async function openPage(id) {
    await swr(pageKey(id), function () { return fetchPage(id); }, applyPage);
  }

  async function loadPenugasan() {
    const range = monthRange();
    $("fltDari").value = range.dari;
    $("fltSampai").value = range.sampai;
    await openPage(sessionStorage.getItem("last_penugasan") || "");
    idle(function () { ensurePdfLibs().catch(function () {}); });
  }

  function selectPenugasan(id) { return openPage(id); }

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
      cacheSet(pageKey(state.current.id), { penugasan: state.penugasan, selected: state.current.id, rekap: state.rekap });
    } catch (e) {
      $("rekapBody").innerHTML = '<tr><td colspan="9" class="empty-row">' + esc(e.message) + "</td></tr>";
    }
  }

  function drawRekap() {
    const d = state.rekap;
    $("rekapSub").textContent = periodLabel() + " - " + d.jurnal.length + " pertemuan, total " + d.totalJP + " JP";
    $("rekapBody").innerHTML = d.jurnal.length
      ? d.jurnal.map(function (j) {
          return "<tr><td>" + j.ke + "</td><td>" + esc(formatDateId(j.tanggal, true)) + '</td><td class="desc-cell">' + esc(j.topik) + "</td><td>" + j.jp +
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
  const STATUS_LABEL = { H: "Hadir", I: "Izin", S: "Sakit", A: "Alpha" };

  function buildPdf(JsPDF, d) {
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const p = d.penugasan;
    const matriks = d.matriks || {};
    const K = PDFKit;

    K.title(doc, pw, "REKAP JURNAL PEMBELAJARAN DAN PRESENSI SISWA", SCHOOL_NAME);
    const y0 = K.infoBlock(doc, [
      ["Guru", d.guru],
      ["Mata pelajaran", p.mapel],
      ["Kelas", p.kelas + (p.jurusan ? " - " + p.jurusan : "")],
      ["Tahun pelajaran", p.tahun + " " + p.semester],
      ["Periode", d.periode]
    ]);

    const sum = { jp: 0, H: 0, I: 0, S: 0, A: 0 };
    d.jurnal.forEach(function (j) { sum.jp += j.jp; sum.H += j.H; sum.I += j.I; sum.S += j.S; sum.A += j.A; });

    // 1. Jurnal per pertemuan
    doc.autoTable({
      startY: y0,
      head: [["Pertemuan Ke", "Tanggal", "Topik Pembelajaran", "JP", "H", "I", "S", "A"]],
      body: d.jurnal.map(function (j) { return [j.ke, formatDateId(j.tanggal, true), j.topik, j.jp, j.H, j.I, j.S, j.A]; }),
      foot: [["", "", "Total", sum.jp, sum.H, sum.I, sum.S, sum.A]],
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 2, valign: "middle" },
      headStyles: K.HEAD,
      footStyles: Object.assign({}, K.FOOT, { halign: "center" }),
      columnStyles: {
        0: { cellWidth: 28, halign: "center" }, 1: { cellWidth: 36, halign: "center" }, 2: { halign: "left" },
        3: { cellWidth: 14, halign: "center" }, 4: { cellWidth: 14, halign: "center" },
        5: { cellWidth: 14, halign: "center" }, 6: { cellWidth: 14, halign: "center" }, 7: { cellWidth: 14, halign: "center" }
      },
      showFoot: "lastPage",
      rowPageBreak: "avoid",
      margin: K.margin(K.SIDE)
    });

    // 2. Matriks kehadiran siswa per pertemuan: maksimal 12 pertemuan per tabel,
    //    pertemuan ke-13 dan seterusnya dibuat tabel baru di lembar baru
    const maxName = d.siswa.reduce(function (m, s) { return Math.max(m, s.nama.length); }, 10);
    const parts = K.chunk(d.jurnal, K.CHUNK);
    let L;

    parts.forEach(function (part, ci) {
      const first = ci === 0;
      const FIXED_COLS = first ? 7 : 2;
      L = K.matrixLayout(pw, { fixed: first ? 10 + 9 * 4 + 12 : 10, maxNameChars: maxName, nData: part.length, dataMin: 11.5, dataMax: 22 });
      const colStyles = { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: L.nameW, halign: "left" } };
      if (first) {
        colStyles[2] = { cellWidth: 9, halign: "center" }; colStyles[3] = { cellWidth: 9, halign: "center" };
        colStyles[4] = { cellWidth: 9, halign: "center" }; colStyles[5] = { cellWidth: 9, halign: "center" };
        colStyles[6] = { cellWidth: 12, halign: "center" };
      }
      part.forEach(function (j, i) { colStyles[FIXED_COLS + i] = { cellWidth: L.dataW, halign: "center" }; });

      doc.addPage();
      const rentang = part.length ? "Pertemuan Ke-" + part[0].ke + " sampai Ke-" + part[part.length - 1].ke : "";
      const y = K.section(doc, 16, "Rekap Kehadiran per Pertemuan" + (first ? "" : " (Lanjutan: " + rentang + ")"), [
        p.mapel + " | " + p.kelas + " | " + d.periode + " | " + d.jurnal.length + " pertemuan",
        "Angka di kepala kolom adalah nomor pertemuan dan tanggalnya. H = Hadir, I = Izin, S = Sakit, A = Alpha, - = tidak tercatat."
      ], K.SIDE);

      doc.autoTable({
        startY: y,
        head: [(first ? ["No", "Nama Siswa", "H", "I", "S", "A", "%"] : ["No", "Nama Siswa"]).concat(part.map(function (j) {
          return j.ke + "\n" + j.tanggal.slice(8, 10) + "/" + j.tanggal.slice(5, 7);
        }))],
        body: d.siswa.map(function (s, i) {
          const per = s.H + s.I + s.S + s.A;
          const base = first ? [i + 1, s.nama, s.H, s.I, s.S, s.A, per ? Math.round((s.H / per) * 100) + "%" : "-"] : [i + 1, s.nama];
          return base.concat(part.map(function (j) { return (matriks[s.nis] || {})[j.id] || "-"; }));
        }),
        theme: "grid",
        styles: { fontSize: 9, cellPadding: 1.6, valign: "middle" },
        headStyles: K.HEAD,
        columnStyles: colStyles,
        rowPageBreak: "avoid",
        margin: K.margin(K.SIDE),
        didParseCell: function (h) {
          if (h.column.index < FIXED_COLS) return;
          if (h.section === "head") { h.cell.styles.fontSize = 7.5; return; }
          if (h.section !== "body") return;
          const v = h.cell.raw;
          if (v === "I") { h.cell.styles.fillColor = [219, 234, 254]; h.cell.styles.textColor = [30, 64, 175]; h.cell.styles.fontStyle = "bold"; }
          else if (v === "S") { h.cell.styles.fillColor = [254, 243, 199]; h.cell.styles.textColor = [146, 64, 14]; h.cell.styles.fontStyle = "bold"; }
          else if (v === "A") { h.cell.styles.fillColor = [254, 226, 226]; h.cell.styles.textColor = [153, 27, 27]; h.cell.styles.fontStyle = "bold"; }
          else { h.cell.styles.textColor = [100, 116, 139]; }
        }
      });
    });

    // 3. Rincian: siapa tidak hadir pada pertemuan ke berapa dan alasannya (lembar baru)
    const rincian = d.siswa.map(function (s) {
      const items = [];
      d.jurnal.forEach(function (j) {
        const st = (matriks[s.nis] || {})[j.id];
        if (st && st !== "H") items.push("Ke-" + j.ke + " (" + formatDateId(j.tanggal, true) + ") " + STATUS_LABEL[st]);
      });
      return { nama: s.nama, items: items };
    }).filter(function (x) { return x.items.length; });

    let endY;
    if (!rincian.length) {
      const y = K.ensureSpace(doc, doc.lastAutoTable.finalY + 10, 20);
      doc.setFont("helvetica", "bold"); doc.setFontSize(12);
      doc.text("Rincian Ketidakhadiran Siswa", K.SIDE, y);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9);
      doc.text("Semua siswa hadir pada seluruh pertemuan.", K.SIDE, y + 6);
      endY = y + 8;
    } else {
      doc.addPage();
      const y = K.section(doc, 16, "Rincian Ketidakhadiran Siswa", null, K.SIDE);
      const usable = pw - K.SIDE * 2;
      const nameW = K.matrixLayout(pw, { fixed: 58, maxNameChars: maxName, nData: 0, dataMin: 11.5, dataMax: 22 }).nameW;
      doc.autoTable({
        startY: y,
        head: [["No", "Nama Siswa", "Pertemuan Tidak Hadir (Tanggal, Alasan)", "Jumlah"]],
        body: rincian.map(function (x, i) { return [i + 1, x.nama, x.items.join("; "), x.items.length]; }),
        theme: "grid",
        styles: { fontSize: 9, cellPadding: 1.8, valign: "middle" },
        headStyles: K.HEAD,
        columnStyles: {
          0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: nameW, halign: "left" },
          2: { cellWidth: usable - 10 - nameW - 20, halign: "left" }, 3: { cellWidth: 20, halign: "center" }
        },
        rowPageBreak: "avoid",
        margin: K.margin(K.SIDE)
      });
      endY = doc.lastAutoTable.finalY;
    }

    K.signature(doc, pw, endY + 12, d.guru);
    K.pageNumbers(doc, pw, ph);
    return doc;
  }

  async function downloadPdf() {
    if (!state.rekap) return;
    try {
      await ensurePdfLibs();
      const periode = periodLabel();
      const doc = buildPdf(window.jspdf.jsPDF, {
        guru: session.nama || "",
        penugasan: state.rekap.penugasan,
        periode: periode,
        jurnal: state.rekap.jurnal,
        siswa: state.rekap.siswa,
        matriks: state.rekap.matriks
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
  $("btnReset").addEventListener("click", function () {
    resetDialog({
      type: "jurnal",
      currentIds: state.current ? [state.current.id] : [],
      onDone: async function () { resetForm(true); await loadRekap(); }
    });
  });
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