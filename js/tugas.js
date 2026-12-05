/**
 * TUGAS SISWA
 * Guru (dan admin yang mengajar) memilih kelas, melihat tugas kelas itu,
 * menambah/mengubah/menghapus tugas, dan mengisi nilai tugas tiap siswa.
 */
(function () {
  "use strict";

  const session = Auth.requireLogin();
  if (!session) return;

  const { esc, toast, call, openModal, fieldHtml, readForm, askDelete, copyText, todayIso, addDaysIso, formatDateId, SCHOOL_NAME, slug, swr, cacheSet, ensurePdfLibs, idle, resetDialog } = UI;

  const root = PKLLayout.mount({
    active: "tugas",
    title: "Tugas Siswa",
    subtitle: "Beri tugas kepada kelas dan catat nilainya"
  });

  const state = { penugasan: [], kelas: [], current: "", tugasPenugasan: [], tugas: [], jumlahSiswa: 0, roster: null };
  const $ = function (id) { return document.getElementById(id); };

  root.innerHTML =
    '<div class="stack">' +
      '<div class="dashboard-card admin-page">' +
        '<div class="dashboard-card-header"><div class="card-heading"><h2>Kelas</h2>' +
        "<p>Pilih kelas untuk melihat dan memberi tugas.</p></div></div>" +
        '<div class="dashboard-card-body">' +
          '<div class="form-group" style="margin:0"><label for="selKelas">Kelas yang diampu</label><select id="selKelas"></select></div>' +
          '<p class="muted hidden" id="noKelas" style="margin:14px 0 0">Anda belum memiliki penugasan aktif. Minta admin menambahkannya di menu Penugasan Guru.</p>' +
        "</div></div>" +
      '<div class="dashboard-card admin-page hidden" id="tugasCard">' +
        '<div class="dashboard-card-header"><div class="card-heading"><h2>Daftar tugas</h2><p id="tugasSub"></p></div>' +
        '<div class="header-actions"><button type="button" class="btn btn-secondary" id="btnLaporan"><i class="fa-solid fa-file-pdf"></i> Unduh PDF nilai</button>' +
        '<button type="button" class="btn btn-danger-outline" id="btnResetTugas"><i class="fa-solid fa-rotate-left"></i> Reset tugas</button>' +
        '<button type="button" class="btn btn-primary" id="btnAddTugas"><i class="fa-solid fa-plus"></i> Tambah tugas</button></div></div>' +
        '<div class="dashboard-card-body">' +
          '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr>' +
          "<th>No</th><th>Diberikan</th><th>Deadline</th><th>Mata pelajaran</th><th>Keterangan</th><th>Dinilai</th><th>Belum Tuntas</th><th>Rata-rata</th><th>Aksi</th></tr></thead>" +
          '<tbody id="tugasBody"></tbody></table></div>' +
        "</div></div>" +
    "</div>";

  /* ---------- data ---------- */
  function kelasLabel(p) { return p.kelas + (p.jurusan ? " - " + p.jurusan : ""); }

  function applyKelasData(k) {
    state.tugasPenugasan = k.penugasan;
    state.tugas = k.tugas;
    state.jumlahSiswa = k.jumlahSiswa;
    if (k.siswa) state.roster = k.siswa;
    drawTugas();
  }

  /** Menampilkan hasil guruGetTugasPage (dari cache maupun dari server). */
  function applyKelasPage(d) {
    const sel = $("selKelas");
    state.penugasan = d.penugasan;
    const seen = {};
    state.kelas = [];
    d.penugasan.forEach(function (p) {
      if (!seen[p.idKelas]) { seen[p.idKelas] = true; state.kelas.push(p); }
    });
    if (!state.kelas.length) {
      sel.disabled = true;
      sel.innerHTML = "";
      $("noKelas").classList.remove("hidden");
      return;
    }
    $("noKelas").classList.add("hidden");
    sel.disabled = false;
    const options = state.kelas.map(function (p) { return '<option value="' + esc(p.idKelas) + '">' + esc(kelasLabel(p)) + "</option>"; }).join("");
    if (sel.innerHTML !== options) sel.innerHTML = options;
    sel.value = d.idKelas;
    state.current = d.idKelas;
    sessionStorage.setItem("last_kelas_tugas", d.idKelas);
    $("tugasCard").classList.remove("hidden");
    cacheSet("tugaskelas:" + d.idKelas, d.kelas);
    applyKelasData(d.kelas);
  }

  async function loadPenugasan() {
    const last = sessionStorage.getItem("last_kelas_tugas") || "";
    $("tugasBody").innerHTML = '<tr><td colspan="9" class="empty-row">Memuat data...</td></tr>';
    await swr("tugas:page:" + last, async function () {
      return (await call("guruGetTugasPage", { idKelas: last })).data;
    }, applyKelasPage);
    idle(function () { ensurePdfLibs().catch(function () {}); });
  }

  async function selectKelas(idKelas) {
    state.current = idKelas;
    state.roster = null;
    sessionStorage.setItem("last_kelas_tugas", idKelas);
    $("tugasCard").classList.remove("hidden");
    $("tugasBody").innerHTML = '<tr><td colspan="9" class="empty-row">Memuat data...</td></tr>';
    try {
      await swr("tugaskelas:" + idKelas, async function () {
        return (await call("guruGetTugas", { idKelas: idKelas })).data;
      }, function (k) { if (state.current === idKelas) applyKelasData(k); });
    } catch (e) {
      $("tugasBody").innerHTML = '<tr><td colspan="9" class="empty-row">' + esc(e.message) + "</td></tr>";
    }
  }

  /** Muat ulang data kelas terpilih dari server (setelah tugas disimpan atau dihapus). */
  async function reloadTugas() {
    $("tugasBody").innerHTML = '<tr><td colspan="9" class="empty-row">Memuat data...</td></tr>';
    try {
      const r = await call("guruGetTugas", { idKelas: state.current });
      cacheSet("tugaskelas:" + state.current, r.data);
      cacheSet("tugas:page:" + state.current, { penugasan: state.penugasan, idKelas: state.current, kelas: r.data });
      applyKelasData(r.data);
    } catch (e) {
      $("tugasBody").innerHTML = '<tr><td colspan="9" class="empty-row">' + esc(e.message) + "</td></tr>";
    }
  }

  function belumCell(t, i) {
    return t.belum && t.belum.length
      ? '<button type="button" class="chip-button" data-act="belum" data-i="' + i + '" title="Lihat siswa yang belum mengumpulkan">' + t.belum.length + " siswa</button>"
      : '<span class="status-badge success">Lengkap</span>';
  }

  function drawTugas() {
    $("tugasSub").textContent = state.jumlahSiswa + " siswa, " + state.tugas.length + " tugas";
    $("btnAddTugas").disabled = !state.jumlahSiswa;
    if (!state.tugas.length) {
      $("tugasBody").innerHTML = '<tr><td colspan="9" class="empty-row">' +
        (state.jumlahSiswa ? "Belum ada tugas untuk kelas ini. Klik Tambah tugas." : "Kelas ini belum memiliki siswa. Minta admin mengimport data siswa.") + "</td></tr>";
      return;
    }
    const today = todayIso();
    $("tugasBody").innerHTML = state.tugas.map(function (t, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(formatDateId(t.tanggal, true)) + "</td><td>" + esc(formatDateId(t.deadline, true)) +
        (t.deadline < today ? ' <span class="status-badge warning">Lewat</span>' : "") + "</td><td>" + esc(t.mapel) +
        '</td><td class="desc-cell">' + esc(t.keterangan) + "</td><td>" + t.dinilai + " / " + state.jumlahSiswa + "</td><td>" + belumCell(t, i) + "</td><td>" +
        (t.rataRata === null ? "-" : t.rataRata) + '</td><td><div class="table-actions">' +
        '<button type="button" class="table-action" data-act="edit" data-i="' + i + '" title="Ubah tugas dan nilai" aria-label="Ubah tugas dan nilai"><i class="fa-solid fa-pen"></i></button>' +
        '<button type="button" class="table-action danger" data-act="delete" data-i="' + i + '" title="Hapus tugas" aria-label="Hapus tugas"><i class="fa-solid fa-trash"></i></button>' +
        "</div></td></tr>";
    }).join("");
  }

  async function ensureRoster() {
    if (state.roster) return state.roster;
    const r = await call("guruGetSiswaKelas", { idPenugasan: state.tugasPenugasan[0].id });
    state.roster = r.data.siswa;
    return state.roster;
  }

  /* ---------- form tambah / ubah ---------- */
  async function openTugasForm(row) {
    let detail = null;
    let siswa;
    try {
      if (row) {
        const r = await call("guruGetTugasDetail", { id: row.id });
        detail = r.data;
        siswa = detail.siswa;
      } else {
        siswa = await ensureRoster();
      }
    } catch (e) {
      toast(e.message, "error");
      return;
    }

    const nilaiMap = {};
    if (detail) detail.nilai.forEach(function (n) { nilaiMap[n.nis] = n.nilai; });
    const t = detail ? detail.tugas : null;
    const today = todayIso();

    const body =
      fieldHtml({
        name: "idPenugasan", label: "Mata pelajaran", type: "select",
        value: t ? t.idPenugasan : state.tugasPenugasan[0].id,
        options: state.tugasPenugasan.map(function (p) { return { value: p.id, label: p.mapel }; })
      }) +
      '<div class="journal-grid">' +
        fieldHtml({ name: "tanggal", label: "Tanggal diberikan", type: "date", value: t ? t.tanggal : today }) +
        fieldHtml({ name: "deadline", label: "Deadline", type: "date", value: t ? t.deadline : addDaysIso(today, 7) }) +
      "</div>" +
      '<div class="form-group"><label for="f_keterangan">Keterangan tugas</label>' +
      '<textarea id="f_keterangan" name="keterangan" rows="3" maxlength="500" placeholder="Contoh: Merancang rangkaian sensor suhu dan mengumpulkan laporan singkat">' + esc(t ? t.keterangan : "") + "</textarea></div>" +
      '<div class="presence-head"><strong>Nilai tugas siswa</strong></div>' +
      '<p class="field-hint" style="margin:-4px 0 10px">Isi angka 0 sampai 100. Kosongkan jika belum dinilai atau belum dikerjakan; bisa dilengkapi nanti lewat tombol ubah.</p>' +
      '<div class="mini-table-wrap" style="max-height:none"><table class="mini-table"><thead><tr><th>No</th><th>Nama</th><th style="text-align:right">Nilai</th></tr></thead><tbody>' +
      siswa.map(function (s, i) {
        const v = nilaiMap[s.nis];
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(s.nama) + '</td><td style="text-align:right"><input class="nilai-input" type="number" min="0" max="100" step="any" inputmode="decimal" data-nis="' +
          esc(s.nis) + '" value="' + (v === undefined ? "" : v) + '" aria-label="Nilai ' + esc(s.nama) + '"></td></tr>';
      }).join("") + "</tbody></table></div>" +
      '<p class="nilai-summary" id="nilaiSummary"></p>';

    const m = openModal({
      title: row ? "Ubah tugas" : "Tambah tugas",
      width: 680,
      body: body,
      confirmText: row ? "Simpan perubahan" : "Simpan tugas",
      onConfirm: async function (el) {
        const v = readForm(el);
        if (!v.tanggal || !v.deadline) throw new Error("Tanggal diberikan dan deadline wajib diisi.");
        if (v.deadline < v.tanggal) throw new Error("Deadline tidak boleh sebelum tanggal tugas diberikan.");
        if (!v.keterangan) throw new Error("Keterangan tugas wajib diisi.");
        const nilai = [];
        const inputs = el.querySelectorAll(".nilai-input");
        for (let i = 0; i < inputs.length; i++) {
          const raw = inputs[i].value.trim();
          if (raw !== "") {
            const n = Number(raw);
            if (!isFinite(n) || n < 0 || n > 100) throw new Error("Nilai baris " + (i + 1) + " harus antara 0 dan 100.");
          }
          nilai.push({ nis: inputs[i].dataset.nis, nilai: raw });
        }
        const r = await call("guruSaveTugas", {
          id: row ? row.id : "", idPenugasan: v.idPenugasan, tanggal: v.tanggal, deadline: v.deadline, keterangan: v.keterangan, nilai: nilai
        });
        toast(r.message, "success");
        reloadTugas();
      }
    });

    function updateSummary() {
      const vals = [].slice.call(m.el.querySelectorAll(".nilai-input")).map(function (i) { return i.value.trim(); }).filter(function (x) { return x !== "" && isFinite(Number(x)); }).map(Number);
      const avg = vals.length ? Math.round((vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) * 10) / 10 : null;
      m.el.querySelector("#nilaiSummary").textContent = "Terisi " + vals.length + " dari " + siswa.length + " siswa" + (avg === null ? "" : ", rata-rata " + avg);
    }
    m.el.addEventListener("input", function (e) { if (e.target.classList.contains("nilai-input")) updateSummary(); });
    m.el.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || !e.target.classList.contains("nilai-input")) return;
      e.preventDefault();
      const all = [].slice.call(m.el.querySelectorAll(".nilai-input"));
      const next = all[all.indexOf(e.target) + 1];
      if (next) { next.focus(); next.select(); }
    });
    updateSummary();
  }

  /* ---------- siswa yang belum mengumpulkan ---------- */
  function openBelumModal(t) {
    const kelasInfo = state.kelas.filter(function (k) { return k.idKelas === state.current; })[0];
    const kelasText = kelasInfo ? kelasLabel(kelasInfo) : "";
    const m = openModal({
      title: "Belum mengumpulkan",
      hideFooter: true,
      width: 520,
      body:
        '<p class="muted"><strong>' + esc(t.mapel) + "</strong> - " + esc(t.keterangan) + "<br>Deadline " + esc(formatDateId(t.deadline, true)) +
        ". " + t.belum.length + " dari " + state.jumlahSiswa + " siswa belum mengumpulkan. Tugas tanpa nilai dianggap belum mengumpulkan.</p>" +
        '<ol class="plain-list">' + t.belum.map(function (s) { return "<li>" + esc(s.nama) + "</li>"; }).join("") + "</ol>" +
        '<div class="credential-actions"><button type="button" class="btn btn-primary" data-copy><i class="fa-regular fa-copy"></i> Salin daftar</button>' +
        '<button type="button" class="btn btn-secondary" data-close>Tutup</button></div>'
    });
    m.el.querySelector("[data-copy]").addEventListener("click", function () {
      const text = "Belum mengumpulkan tugas: " + t.keterangan + "\n" + t.mapel + " - " + kelasText + " (deadline " + formatDateId(t.deadline, true) + ")\n\n" +
        t.belum.map(function (s, i) { return (i + 1) + ". " + s.nama; }).join("\n");
      copyText(text).then(
        function () { toast("Daftar tersalin.", "success"); },
        function () { toast("Gagal menyalin. Salin manual dari daftar di atas.", "error"); }
      );
    });
  }

  /* ---------- laporan nilai PDF ---------- */
  function fmt(n) { return n === null || n === undefined || isNaN(n) ? "-" : String(Math.round(n * 10) / 10); }

  function buildNilaiPdf(JsPDF, d, opts) {
    const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const p = d.penugasan;
    const n = d.tugas.length;
    const K = PDFKit;

    const rows = d.siswa.map(function (s) {
      let sum = 0, filled = 0;
      d.tugas.forEach(function (t) { const v = s.nilai[t.id]; if (v !== undefined) { sum += v; filled++; } });
      const avg = opts.nolkan ? (n ? sum / n : null) : (filled ? sum / filled : null);
      return { s: s, belum: n - filled, avg: avg };
    });
    const perTugas = d.tugas.map(function (t) {
      let sum = 0, c = 0;
      d.siswa.forEach(function (s) { const v = s.nilai[t.id]; if (v !== undefined) { sum += v; c++; } });
      return { dinilai: c, avg: c ? sum / c : null };
    });
    const avgs = rows.map(function (r) { return r.avg; }).filter(function (v) { return v !== null; });
    const classAvg = avgs.length ? avgs.reduce(function (a, b) { return a + b; }, 0) / avgs.length : null;
    const totalBelum = rows.reduce(function (a, r) { return a + r.belum; }, 0);

    K.title(doc, pw, "LAPORAN NILAI TUGAS SISWA", SCHOOL_NAME);
    const y0 = K.infoBlock(doc, [
      ["Guru", d.guru],
      ["Mata pelajaran", p.mapel],
      ["Kelas", p.kelas + (p.jurusan ? " - " + p.jurusan : "")],
      ["Tahun pelajaran", p.tahun + " " + p.semester],
      ["Jumlah tugas", n + " tugas, " + d.siswa.length + " siswa"]
    ]);

    // 1. Daftar tugas
    doc.autoTable({
      startY: y0,
      head: [["Kode", "Tanggal Diberikan", "Deadline", "Keterangan Tugas", "Dinilai", "Rata-Rata"]],
      body: d.tugas.map(function (t, i) {
        return ["T" + t.no, formatDateId(t.tanggal, true), formatDateId(t.deadline, true), t.keterangan, perTugas[i].dinilai + " / " + d.siswa.length, fmt(perTugas[i].avg)];
      }),
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 2, valign: "middle" },
      headStyles: K.HEAD,
      columnStyles: {
        0: { cellWidth: 16, halign: "center" }, 1: { cellWidth: 38, halign: "center" }, 2: { cellWidth: 34, halign: "center" },
        3: { halign: "left" }, 4: { cellWidth: 24, halign: "center" }, 5: { cellWidth: 24, halign: "center" }
      },
      rowPageBreak: "avoid",
      margin: K.margin(K.SIDE)
    });

    // 2. Nilai tiap siswa per tugas: maksimal 12 tugas per tabel,
    //    tugas ke-13 dan seterusnya dibuat tabel baru di lembar baru
    const maxName = d.siswa.reduce(function (m, s) { return Math.max(m, s.nama.length); }, 10);
    const parts = K.chunk(d.tugas, K.CHUNK);
    let L;

    parts.forEach(function (part, ci) {
      const first = ci === 0;
      const FIXED = first ? 4 : 2;
      L = K.matrixLayout(pw, { fixed: first ? 10 + 26 + 22 : 10, maxNameChars: maxName, nData: part.length, dataMin: 11.5, dataMax: 22 });
      const colStyles = { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: L.nameW, halign: "left" } };
      if (first) {
        colStyles[2] = { cellWidth: 26, halign: "center" };
        colStyles[3] = { cellWidth: 22, halign: "center", fontStyle: "bold" };
      }
      part.forEach(function (t, i) { colStyles[FIXED + i] = { cellWidth: L.dataW, halign: "center" }; });

      doc.addPage();
      const rentang = part.length ? "T" + part[0].no + " sampai T" + part[part.length - 1].no : "";
      const y = K.section(doc, 16, "Nilai Siswa per Tugas" + (first ? "" : " (Lanjutan: " + rentang + ")"),
        [p.mapel + " | " + p.kelas + " | Kode T1 sampai T" + n + " sesuai daftar tugas"], K.SIDE);

      const offset = ci * K.CHUNK;
      doc.autoTable({
        startY: y,
        head: [(first ? ["No", "Nama Siswa", "Belum Tuntas", "Rata-Rata"] : ["No", "Nama Siswa"]).concat(part.map(function (t) { return "T" + t.no; }))],
        body: rows.map(function (r, i) {
          const base = first ? [i + 1, r.s.nama, r.belum, fmt(r.avg)] : [i + 1, r.s.nama];
          return base.concat(part.map(function (t) {
            const v = r.s.nilai[t.id];
            return v === undefined ? "-" : fmt(v);
          }));
        }),
        foot: [(first ? ["", "Rata-Rata", "Total " + totalBelum, fmt(classAvg)] : ["", "Rata-Rata"]).concat(part.map(function (t, i) { return fmt(perTugas[offset + i].avg); }))],
        theme: "grid",
        styles: { fontSize: 9, cellPadding: 1.8, valign: "middle" },
        headStyles: K.HEAD,
        footStyles: K.FOOT,
        columnStyles: colStyles,
        showFoot: "lastPage",
        rowPageBreak: "avoid",
        margin: K.margin(K.SIDE),
        didParseCell: function (h) {
          if (h.section === "body" && h.column.index >= FIXED && h.cell.raw === "-") {
            h.cell.styles.textColor = [180, 83, 9];
          }
          if (first && h.section === "body" && h.column.index === 2 && Number(h.cell.raw) > 0) {
            h.cell.styles.textColor = [180, 83, 9];
            h.cell.styles.fontStyle = "bold";
          }
          if (h.section === "foot" && h.column.index === 1) h.cell.styles.halign = "left";
        }
      });
    });

    let ny = K.ensureSpace(doc, doc.lastAutoTable.finalY + 8, 46);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(opts.nolkan
      ? "Rata-rata siswa dihitung dari seluruh " + n + " tugas; tugas yang belum dikumpulkan dihitung 0."
      : "Rata-rata siswa dihitung hanya dari tugas yang sudah memiliki nilai.", K.SIDE, ny);
    doc.text("Belum Tuntas = jumlah tugas yang belum dikumpulkan atau belum ada nilainya (ditandai -). Rata-rata pada baris bawah adalah rata-rata tiap tugas dari siswa yang sudah dinilai.", K.SIDE, ny + 5);

    K.signature(doc, pw, ny + 14, d.guru);
    K.pageNumbers(doc, pw, ph);
    return doc;
  }

  function openLaporanNilai() {
    if (!state.tugasPenugasan.length) return;
    openModal({
      title: "Unduh PDF nilai tugas",
      width: 520,
      confirmText: "Unduh PDF",
      body:
        fieldHtml({ name: "idPenugasan", label: "Mata pelajaran", type: "select", value: state.tugasPenugasan[0].id,
          options: state.tugasPenugasan.map(function (p) { return { value: p.id, label: p.mapel }; }) }) +
        '<label class="check-row"><input type="checkbox" id="chkNol" checked> <span>Hitung tugas yang belum dikumpulkan sebagai nilai 0 pada rata-rata siswa</span></label>' +
        '<p class="field-hint">Jika tidak dicentang, rata-rata hanya dihitung dari tugas yang sudah ada nilainya. Laporan memuat seluruh tugas pada mata pelajaran ini.</p>',
      onConfirm: async function (el) {
        await ensurePdfLibs();
        const idPenugasan = el.querySelector("#f_idPenugasan").value;
        const nolkan = el.querySelector("#chkNol").checked;
        const r = await call("guruGetLaporanNilai", { idPenugasan: idPenugasan });
        if (!r.data.tugas.length) throw new Error("Mata pelajaran ini belum memiliki tugas.");
        if (!r.data.siswa.length) throw new Error("Kelas ini belum memiliki siswa.");
        const doc = buildNilaiPdf(window.jspdf.jsPDF, Object.assign({ guru: session.nama || "" }, r.data), { nolkan: nolkan });
        const p = r.data.penugasan;
        doc.save("Nilai_Tugas_" + slug(p.mapel) + "_" + slug(p.kelas) + ".pdf");
        toast("PDF nilai berhasil dibuat.", "success");
      }
    });
  }

  /* ---------- peristiwa ---------- */
  $("selKelas").addEventListener("change", function (e) {
    selectKelas(e.target.value).catch(function (err) { toast(err.message, "error"); });
  });
  $("btnAddTugas").addEventListener("click", function () { openTugasForm(null); });
  $("btnLaporan").addEventListener("click", openLaporanNilai);
  $("btnResetTugas").addEventListener("click", function () {
    resetDialog({
      type: "tugas",
      currentIds: state.tugasPenugasan.map(function (p) { return p.id; }),
      onDone: function () { return reloadTugas(); }
    });
  });
  $("tugasBody").addEventListener("click", function (e) {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const row = state.tugas[Number(b.dataset.i)];
    if (b.dataset.act === "edit") return openTugasForm(row);
    if (b.dataset.act === "belum") return openBelumModal(row);
    askDelete({
      what: "tugas",
      name: row.keterangan.length > 70 ? row.keterangan.slice(0, 70) + "..." : row.keterangan,
      action: "guruDeleteTugas",
      payload: { id: row.id },
      done: reloadTugas
    });
  });

  loadPenugasan().catch(function (e) { toast(e.message, "error"); });
})();