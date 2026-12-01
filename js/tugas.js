/**
 * TUGAS SISWA
 * Guru (dan admin yang mengajar) memilih kelas, melihat tugas kelas itu,
 * menambah/mengubah/menghapus tugas, dan mengisi nilai tugas tiap siswa.
 */
(function () {
  "use strict";

  const session = Auth.requireLogin();
  if (!session) return;

  const { esc, toast, call, openModal, fieldHtml, readForm, askDelete, todayIso, addDaysIso, formatDateId } = UI;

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
        '<button type="button" class="btn btn-primary" id="btnAddTugas"><i class="fa-solid fa-plus"></i> Tambah tugas</button></div>' +
        '<div class="dashboard-card-body">' +
          '<div class="table-wrapper"><table class="data-table admin-table"><thead><tr>' +
          "<th>No</th><th>Diberikan</th><th>Deadline</th><th>Mata pelajaran</th><th>Keterangan</th><th>Dinilai</th><th>Rata-rata</th><th>Aksi</th></tr></thead>" +
          '<tbody id="tugasBody"></tbody></table></div>' +
        "</div></div>" +
    "</div>";

  /* ---------- data ---------- */
  function kelasLabel(p) { return p.kelas + (p.jurusan ? " - " + p.jurusan : ""); }

  async function loadPenugasan() {
    const r = await call("guruGetPenugasan");
    state.penugasan = r.data.penugasan;
    const seen = {};
    state.kelas = [];
    state.penugasan.forEach(function (p) {
      if (!seen[p.idKelas]) { seen[p.idKelas] = true; state.kelas.push(p); }
    });
    state.kelas.sort(function (a, b) { return a.kelas.localeCompare(b.kelas, "id", { numeric: true }); });
    const sel = $("selKelas");
    if (!state.kelas.length) {
      sel.disabled = true;
      sel.innerHTML = "";
      $("noKelas").classList.remove("hidden");
      return;
    }
    sel.innerHTML = state.kelas.map(function (p) { return '<option value="' + esc(p.idKelas) + '">' + esc(kelasLabel(p)) + "</option>"; }).join("");
    const last = sessionStorage.getItem("last_kelas_tugas");
    if (last && state.kelas.some(function (p) { return p.idKelas === last; })) sel.value = last;
    await selectKelas(sel.value);
  }

  async function selectKelas(idKelas) {
    state.current = idKelas;
    state.roster = null;
    sessionStorage.setItem("last_kelas_tugas", idKelas);
    $("tugasCard").classList.remove("hidden");
    await reloadTugas();
  }

  async function reloadTugas() {
    $("tugasBody").innerHTML = '<tr><td colspan="8" class="empty-row">Memuat data...</td></tr>';
    try {
      const r = await call("guruGetTugas", { idKelas: state.current });
      state.tugasPenugasan = r.data.penugasan;
      state.tugas = r.data.tugas;
      state.jumlahSiswa = r.data.jumlahSiswa;
      drawTugas();
    } catch (e) {
      $("tugasBody").innerHTML = '<tr><td colspan="8" class="empty-row">' + esc(e.message) + "</td></tr>";
    }
  }

  function drawTugas() {
    $("tugasSub").textContent = state.jumlahSiswa + " siswa, " + state.tugas.length + " tugas";
    $("btnAddTugas").disabled = !state.jumlahSiswa;
    if (!state.tugas.length) {
      $("tugasBody").innerHTML = '<tr><td colspan="8" class="empty-row">' +
        (state.jumlahSiswa ? "Belum ada tugas untuk kelas ini. Klik Tambah tugas." : "Kelas ini belum memiliki siswa. Minta admin mengimport data siswa.") + "</td></tr>";
      return;
    }
    const today = todayIso();
    $("tugasBody").innerHTML = state.tugas.map(function (t, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(formatDateId(t.tanggal, true)) + "</td><td>" + esc(formatDateId(t.deadline, true)) +
        (t.deadline < today ? ' <span class="status-badge warning">Lewat</span>' : "") + "</td><td>" + esc(t.mapel) +
        '</td><td class="desc-cell">' + esc(t.keterangan) + "</td><td>" + t.dinilai + " / " + state.jumlahSiswa + "</td><td>" +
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

  /* ---------- peristiwa ---------- */
  $("selKelas").addEventListener("change", function (e) {
    selectKelas(e.target.value).catch(function (err) { toast(err.message, "error"); });
  });
  $("btnAddTugas").addEventListener("click", function () { openTugasForm(null); });
  $("tugasBody").addEventListener("click", function (e) {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const row = state.tugas[Number(b.dataset.i)];
    if (b.dataset.act === "edit") return openTugasForm(row);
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