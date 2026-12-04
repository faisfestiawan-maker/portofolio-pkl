/**
 * RINGKASAN AKADEMIK SISWA
 * Menampilkan ringkasan tugas (mis. 10 tugas, kurang 2) dan kehadiran
 * per mata pelajaran. Data hanya milik siswa yang login (berdasarkan token).
 */
(function () {
  "use strict";

  const student = Auth.requireStudent();
  if (!student) return;

  const { esc, toast, call, formatDateId } = UI;

  const root = PKLLayout.mount({
    student: true,
    active: "ringkasan",
    title: "Ringkasan Akademik",
    subtitle: "Tugas dan kehadiran"
  });

  root.innerHTML = '<div class="stack" id="ringkasan"><p class="muted">Memuat data...</p></div>';
  const box = document.getElementById("ringkasan");

  function bar(percent, label) {
    const p = Math.max(0, Math.min(100, percent || 0));
    return '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-label="' + esc(label) + '"><span style="width:' + p + '%"></span></div>';
  }

  function tugasCard(t) {
    if (!t.total) {
      return '<div class="summary-card"><span class="summary-label">Tugas</span><strong class="summary-value">0</strong>' +
        '<span class="summary-note">Belum ada tugas dari guru.</span></div>';
    }
    const done = Math.round((t.dinilai / t.total) * 100);
    return '<div class="summary-card"><span class="summary-label">Tugas</span>' +
      '<strong class="summary-value">' + t.dinilai + '<small> / ' + t.total + "</small></strong>" +
      '<span class="summary-note">tugas sudah ada nilainya</span>' + bar(done, "Tugas yang sudah ada nilainya") +
      (t.kurang > 0
        ? '<span class="status-badge warning">Kurang ' + t.kurang + " tugas</span>"
        : '<span class="status-badge success">Semua tugas sudah ada nilainya</span>') +
      '<span class="summary-hint">Tugas tanpa nilai berarti belum dikerjakan atau belum dinilai guru.</span></div>';
  }

  function kehadiranCard(t) {
    if (!t.pertemuan) {
      return '<div class="summary-card"><span class="summary-label">Kehadiran</span><strong class="summary-value">-</strong>' +
        '<span class="summary-note">Belum ada data kehadiran.</span></div>';
    }
    return '<div class="summary-card"><span class="summary-label">Kehadiran</span>' +
      '<strong class="summary-value">' + t.persenHadir + "<small>%</small></strong>" +
      '<span class="summary-note">Hadir ' + t.H + " dari " + t.pertemuan + " pertemuan</span>" + bar(t.persenHadir, "Persentase kehadiran") +
      '<div class="presence-summary" style="margin:0">' +
        '<span class="chip I">Izin ' + t.I + '</span><span class="chip S">Sakit ' + t.S + '</span><span class="chip A">Alpha ' + t.A + "</span></div></div>";
  }

  function nilaiCell(t) {
    if (t.nilai !== null) return '<span class="nilai-pill">' + esc(t.nilai) + "</span>";
    return '<span class="muted-inline">Belum ada nilai</span>' + (t.lewat ? ' <span class="status-badge warning">Lewat deadline</span>' : "");
  }

  function mapelTugas(m) {
    const t = m.tugas;
    const head =
      '<div class="subject-head"><div><strong>' + esc(m.mapel) + "</strong><span>" + esc(m.guru) + "</span></div>" +
      '<div class="subject-count">' + t.total + " tugas " +
      (t.total === 0 ? "" : t.kurang > 0 ? '<span class="status-badge warning">Kurang ' + t.kurang + "</span>" : '<span class="status-badge success">Lengkap</span>') +
      "</div></div>";
    if (!t.total) return '<div class="subject-card">' + head + '<p class="muted" style="margin:10px 0 0">Belum ada tugas.</p></div>';
    return '<div class="subject-card">' + head + bar(Math.round((t.dinilai / t.total) * 100), "Tugas " + m.mapel) +
      '<p class="subject-meta">' + t.dinilai + " dari " + t.total + " tugas sudah ada nilainya" + (t.rataRata !== null ? " - rata-rata nilai " + t.rataRata : "") + "</p>" +
      '<details class="task-list"><summary>Lihat daftar tugas</summary>' +
      '<div class="mini-table-wrap" style="max-height:none"><table class="mini-table"><thead><tr><th>Tugas</th><th>Diberikan</th><th>Deadline</th><th>Nilai</th></tr></thead><tbody>' +
      t.daftar.map(function (x) {
        return "<tr><td>" + esc(x.keterangan) + "</td><td>" + esc(formatDateId(x.tanggal, true)) + "</td><td>" + esc(formatDateId(x.deadline, true)) + "</td><td>" + nilaiCell(x) + "</td></tr>";
      }).join("") + "</tbody></table></div></details></div>";
  }

  function render(d) {
    const hasMapel = d.mapel.length > 0;
    let html =
      '<div class="dashboard-card admin-page"><div class="dashboard-card-header"><div class="card-heading"><h2>Halo, ' + esc(d.siswa.nama) + "</h2>" +
      "<p>NIS " + esc(d.siswa.nis) + " - Kelas " + esc(d.siswa.kelas) + (d.siswa.jurusan ? " (" + esc(d.siswa.jurusan) + ")" : "") + "</p></div>" +
      '<button type="button" class="btn btn-secondary" id="btnRefresh"><i class="fa-solid fa-rotate"></i> Perbarui</button></div></div>';

    if (!hasMapel) {
      html += '<div class="dashboard-card admin-page"><div class="dashboard-card-body"><p class="muted" style="margin:0">Belum ada data. Mata pelajaran, tugas, dan kehadiran akan tampil setelah guru ditugaskan ke kelasmu dan mulai mengisinya.</p></div></div>';
      box.innerHTML = html;
      return;
    }

    html += '<div class="summary-grid">' + tugasCard({ total: d.total.tugas, dinilai: d.total.dinilai, kurang: d.total.kurang }) + kehadiranCard(d.total) + "</div>";

    html += '<div class="dashboard-card admin-page"><div class="dashboard-card-header"><div class="card-heading"><h2>Tugas per mata pelajaran</h2>' +
      "<p>Ketuk daftar tugas untuk melihat nilai tiap tugas.</p></div></div><div class=\"dashboard-card-body\"><div class=\"subject-list\">" +
      d.mapel.map(mapelTugas).join("") + "</div></div></div>";

    html += '<div class="dashboard-card admin-page"><div class="dashboard-card-header"><div class="card-heading"><h2>Kehadiran per mata pelajaran</h2>' +
      "<p>H = Hadir, I = Izin, S = Sakit, A = Alpha.</p></div></div><div class=\"dashboard-card-body\"><div class=\"table-wrapper\"><table class=\"data-table admin-table\"><thead><tr>" +
      "<th>Mata pelajaran</th><th>Pertemuan</th><th>H</th><th>I</th><th>S</th><th>A</th><th>Hadir</th></tr></thead><tbody>" +
      d.mapel.map(function (m) {
        const k = m.kehadiran;
        return "<tr><td><strong>" + esc(m.mapel) + "</strong></td><td>" + k.pertemuan + "</td><td>" + k.H + "</td><td>" + k.I + "</td><td>" + k.S + "</td><td>" + k.A + "</td><td>" +
          (k.persenHadir === null ? "-" : k.persenHadir + "%") + "</td></tr>";
      }).join("") + "</tbody></table></div></div></div>";

    html += '<div class="dashboard-card admin-page"><div class="dashboard-card-header"><div class="card-heading"><h2>Catatan tidak hadir</h2>' +
      "<p>Izin, sakit, dan alpha terbaru.</p></div></div><div class=\"dashboard-card-body\">" +
      (d.riwayatTidakHadir.length
        ? '<ul class="absence-list">' + d.riwayatTidakHadir.map(function (r) {
            return '<li><span class="chip ' + r.status + '">' + esc(r.statusLabel) + "</span><div><strong>" + esc(formatDateId(r.tanggal, true)) + " - " + esc(r.mapel) +
              "</strong><span>" + esc(r.topik) + "</span></div></li>";
          }).join("") + "</ul>"
        : '<p class="muted" style="margin:0">Tidak ada catatan izin, sakit, atau alpha. Pertahankan!</p>') +
      "</div></div>";

    box.innerHTML = html;
  }

  async function load() {
    try {
      const r = await call("siswaGetRingkasan");
      render(r.data);
      const btn = document.getElementById("btnRefresh");
      if (btn) btn.addEventListener("click", function () { btn.disabled = true; load(); });
    } catch (e) {
      box.innerHTML = '<div class="dashboard-card admin-page"><div class="dashboard-card-body"><p class="form-error" style="margin:0">' + esc(e.message) +
        '</p><div class="import-actions"><button type="button" class="btn btn-secondary" id="btnRetry">Coba lagi</button></div></div></div>';
      document.getElementById("btnRetry").addEventListener("click", function () { box.innerHTML = '<p class="muted">Memuat data...</p>'; load(); });
    }
  }

  load();
})();