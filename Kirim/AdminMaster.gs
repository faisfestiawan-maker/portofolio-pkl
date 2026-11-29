/**
 * PKL MONITOR - MASTER DATA ADMIN
 * Tambahkan file ini ke project Google Apps Script yang sama dengan Code.gs.
 * Menggunakan SPREADSHEET_ID yang sudah didefinisikan di Code.gs.
 */

const ADMIN_MASTER_SHEETS = {
  mapel: 'MataPelajaran',
  kelas: 'Kelas',
  penugasan: 'GuruMapel',
  rekap: 'RekapTugas'
};

const ADMIN_MASTER_HEADERS = {
  MataPelajaran: ['IDMapel', 'NamaMapel', 'Jurusan', 'Status'],
  Kelas: ['IDKelas', 'NamaKelas', 'Jurusan', 'Status'],
  GuruMapel: ['IDPenugasan', 'IDGuru', 'IDMapel', 'IDKelas', 'TahunPelajaran', 'Semester', 'Status'],
  RekapTugas: ['IDRekap', 'IDPenugasan', 'NIS', 'JumlahTugas', 'TugasKurang', 'TanggalUpdate']
};

const ADMIN_SESSION_TTL_SECONDS = 21600; // 6 jam

function setupMasterDatabase() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  Object.keys(ADMIN_MASTER_HEADERS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const headers = ADMIN_MASTER_HEADERS[name];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    } else {
      const existing = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getDisplayValues()[0]
        .map(v => String(v).trim());
      const missing = headers.filter(h => !existing.includes(h));
      if (missing.length) {
        sh.getRange(1, sh.getLastColumn() + 1, 1, missing.length).setValues([missing]);
      }
    }
  });

  const classResult = migrateClassesFromStudents_();
  return {
    success: true,
    message: 'Sheet master berhasil disiapkan.',
    data: { createdOrChecked: Object.keys(ADMIN_MASTER_HEADERS), kelasBaru: classResult.inserted, kelasSudahAda: classResult.existing }
  };
}

function cekDatabaseMaster() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  const namaSheet = [
    "DataSiswa",
    "MataPelajaran",
    "Kelas",
    "GuruMapel",
    "RekapTugas"
  ];

  namaSheet.forEach(nama => {
    const sh = ss.getSheetByName(nama);

    if (!sh) {
      console.log(nama + ": SHEET TIDAK DITEMUKAN");
      return;
    }

    const data = sh.getDataRange().getValues();

    console.log("SHEET:", nama);
    console.log("JUMLAH BARIS DATA:", Math.max(0, data.length - 1));
    console.log("HEADER:", data[0]);
  });

  const siswa = ss.getSheetByName("DataSiswa");

  if (siswa) {
    const data = siswa.getDataRange().getValues();
    const header = data[0].map(h => String(h).trim());

    const indexKelas = header.indexOf("Kelas");
    const indexJurusan = header.indexOf("Jurusan");

    const kelasUnik = new Set();

    if (indexKelas !== -1) {
      for (let i = 1; i < data.length; i++) {
        const kelas = String(data[i][indexKelas] || "").trim();
        const jurusan = indexJurusan !== -1
          ? String(data[i][indexJurusan] || "").trim()
          : "";

        if (kelas) {
          kelasUnik.add(kelas + " | " + jurusan);
        }
      }
    }

    console.log("KELAS UNIK DARI DATASISWA:", [...kelasUnik]);
  }
}

function migrateClassesFromStudents_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const students = ss.getSheetByName(SHEET_SISWA || 'DataSiswa');
  const kelasSheet = ss.getSheetByName('Kelas');
  if (!students || !kelasSheet) throw new Error('Sheet DataSiswa atau Kelas tidak ditemukan.');
  const studentRows = sheetObjectsByHeader_(students);
  const existingRows = sheetObjectsByHeader_(kelasSheet);
  const existingKeys = new Set(existingRows.map(r => classKey_(r.NamaKelas, r.Jurusan)));
  let inserted = 0;
  let existing = 0;
  studentRows.forEach(row => {
    const namaKelas = cleanText_(row.Kelas);
    const jurusan = cleanText_(row.Jurusan);
    if (!namaKelas) return;
    const key = classKey_(namaKelas, jurusan);
    if (existingKeys.has(key)) { existing++; return; }
    kelasSheet.appendRow([nextId_('K', kelasSheet, 'IDKelas'), namaKelas, jurusan, 'Aktif']);
    existingKeys.add(key);
    inserted++;
  });
  return { inserted, existing };
}

// Dipanggil saat login berhasil. Tambahkan token ke data response login.
function createGuruSession_(guru) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  const payload = {
    email: cleanText_(guru.email).toLowerCase(),
    id: cleanText_(guru.id),
    role: cleanText_(guru.role).toLowerCase(),
    nama: cleanText_(guru.nama)
  };
  CacheService.getScriptCache().put('PKL_SESSION_' + token, JSON.stringify(payload), ADMIN_SESSION_TTL_SECONDS);
  return token;
}

function requireAdminSession_(data) {
  const token = cleanText_(data.sessionToken);
  if (!token) throw new Error('Sesi tidak ditemukan. Silakan login ulang.');
  const raw = CacheService.getScriptCache().get('PKL_SESSION_' + token);
  if (!raw) throw new Error('Sesi kedaluwarsa. Silakan login ulang.');
  const session = JSON.parse(raw);
  const guru = findGuruByEmail_(session.email);
  if (!guru || cleanText_(guru.Status).toLowerCase() !== 'aktif') throw new Error('Akun tidak aktif atau tidak ditemukan.');
  if (cleanText_(guru.Role).toLowerCase() !== 'admin') throw new Error('Akses ditolak. Fitur ini hanya untuk Admin.');
  return { ...session, guru };
}

function handleAdminGetMasterData(data) {
  try {
    requireAdminSession_(data);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const guru = sheetObjectsByHeader_(ss.getSheetByName('Guru'))
      .map(r => ({ id: r.ID, nama: r.Nama, email: r.Email, jurusan: r.Jurusan, role: r.Role, status: r.Status }));
    const mapel = sheetObjectsByHeader_(ss.getSheetByName('MataPelajaran'))
      .map(r => ({ id: r.IDMapel, nama: r.NamaMapel, jurusan: r.Jurusan, status: r.Status }));
    const kelas = sheetObjectsByHeader_(ss.getSheetByName('Kelas'))
      .map(r => ({ id: r.IDKelas, nama: r.NamaKelas, jurusan: r.Jurusan, status: r.Status }));
    const penugasan = sheetObjectsByHeader_(ss.getSheetByName('GuruMapel'))
      .map(r => ({ id: r.IDPenugasan, idGuru: r.IDGuru, idMapel: r.IDMapel, idKelas: r.IDKelas, tahunPelajaran: r.TahunPelajaran, semester: r.Semester, status: r.Status }));
    return jsonResponse({ success: true, data: { guru, mapel, kelas, penugasan } });
  } catch (err) {
    return jsonResponse({ success: false, message: err.message });
  }
}

function handleAdminSaveGuru(data) {
  return adminLocked_(() => {
    requireAdminSession_(data);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName('Guru');
    if (!sh) throw new Error('Sheet Guru tidak ditemukan.');
    const id = cleanText_(data.id);
    const nama = cleanText_(data.nama);
    const email = cleanText_(data.email).toLowerCase();
    const jurusan = cleanText_(data.jurusan);
    const password = cleanText_(data.password);
    const status = cleanText_(data.status || 'Aktif');
    if (!nama || !email || !jurusan) throw new Error('Nama, email, dan jurusan wajib diisi.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Format email tidak valid.');
    const table = readTable_(sh);
    const c = table.col;
    ['ID','Nama','Password','Email','Jurusan','Role','Status'].forEach(h => { if (c[h] == null) throw new Error('Header Guru tidak memiliki kolom ' + h); });
    const duplicate = table.rows.find(r => cleanText_(r.Email).toLowerCase() === email && cleanText_(r.ID) !== id);
    if (duplicate) throw new Error('Email guru sudah terdaftar.');
    let rowNumber = id ? table.rows.findIndex(r => cleanText_(r.ID) === id) + 2 : 0;
    if (id && rowNumber < 2) throw new Error('Guru tidak ditemukan.');
    if (!id && !password) throw new Error('Password wajib diisi untuk guru baru.');
    const newId = id || nextId_('G', sh, 'ID');
    const oldPassword = rowNumber ? cleanText_(sh.getRange(rowNumber, c.Password + 1).getValue()) : '';
    const row = new Array(sh.getLastColumn()).fill('');
    row[c.ID] = newId; row[c.Nama] = nama; row[c.Password] = password || oldPassword;
    row[c.Email] = email; row[c.Jurusan] = jurusan; row[c.Role] = 'Guru'; row[c.Status] = status;
    if (rowNumber) sh.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row);
    return { success: true, message: id ? 'Data guru diperbarui.' : 'Guru berhasil ditambahkan.', id: newId };
  });
}

function handleAdminSaveMapel(data) {
  return adminLocked_(() => {
    requireAdminSession_(data);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('MataPelajaran');
    const id = cleanText_(data.id), nama = cleanText_(data.nama), jurusan = cleanText_(data.jurusan), status = cleanText_(data.status || 'Aktif');
    if (!nama) throw new Error('Nama mata pelajaran wajib diisi.');
    const t = readTable_(sh), c = t.col;
    const duplicate = t.rows.find(r => norm_(r.NamaMapel) === norm_(nama) && norm_(r.Jurusan) === norm_(jurusan) && cleanText_(r.IDMapel) !== id && cleanText_(r.Status).toLowerCase() !== 'non aktif');
    if (duplicate) throw new Error('Mata pelajaran dengan nama tersebut sudah ada.');
    const idx = id ? t.rows.findIndex(r => cleanText_(r.IDMapel) === id) : -1;
    if (id && idx < 0) throw new Error('Mata pelajaran tidak ditemukan.');
    const newId = id || nextId_('MP', sh, 'IDMapel');
    const row = [newId, nama, jurusan, status];
    if (idx >= 0) sh.getRange(idx + 2, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return { success: true, message: id ? 'Mata pelajaran diperbarui.' : 'Mata pelajaran ditambahkan.', id: newId };
  });
}

function handleAdminSaveKelas(data) {
  return adminLocked_(() => {
    requireAdminSession_(data);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Kelas');
    const id = cleanText_(data.id), nama = cleanText_(data.nama), jurusan = cleanText_(data.jurusan), status = cleanText_(data.status || 'Aktif');
    if (!nama) throw new Error('Nama kelas wajib diisi.');
    const t = readTable_(sh);
    const duplicate = t.rows.find(r => classKey_(r.NamaKelas, r.Jurusan) === classKey_(nama, jurusan) && cleanText_(r.IDKelas) !== id);
    if (duplicate) throw new Error('Kelas tersebut sudah terdaftar.');
    const idx = id ? t.rows.findIndex(r => cleanText_(r.IDKelas) === id) : -1;
    if (id && idx < 0) throw new Error('Kelas tidak ditemukan.');
    const newId = id || nextId_('K', sh, 'IDKelas');
    const row = [newId, nama, jurusan, status];
    if (idx >= 0) sh.getRange(idx + 2, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return { success: true, message: id ? 'Kelas diperbarui.' : 'Kelas ditambahkan.', id: newId };
  });
}

function handleAdminSavePenugasan(data) {
  return adminLocked_(() => {
    requireAdminSession_(data);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName('GuruMapel');
    const idGuru = cleanText_(data.idGuru), idMapel = cleanText_(data.idMapel), idKelas = cleanText_(data.idKelas);
    const tahun = cleanText_(data.tahunPelajaran), semester = cleanText_(data.semester);
    if (!idGuru || !idMapel || !idKelas || !tahun || !semester) throw new Error('Guru, mapel, kelas, tahun pelajaran, dan semester wajib dipilih.');
    const guru = findById_(ss.getSheetByName('Guru'), 'ID', idGuru);
    const mapel = findById_(ss.getSheetByName('MataPelajaran'), 'IDMapel', idMapel);
    const kelas = findById_(ss.getSheetByName('Kelas'), 'IDKelas', idKelas);
    if (!guru || cleanText_(guru.Status).toLowerCase() !== 'aktif' || cleanText_(guru.Role).toLowerCase() !== 'guru') throw new Error('Guru tidak ditemukan atau tidak aktif.');
    if (!mapel || cleanText_(mapel.Status).toLowerCase() !== 'aktif') throw new Error('Mata pelajaran tidak ditemukan atau tidak aktif.');
    if (!kelas || cleanText_(kelas.Status).toLowerCase() !== 'aktif') throw new Error('Kelas tidak ditemukan atau tidak aktif.');
    const t = readTable_(sh);
    const id = cleanText_(data.id);
    const duplicate = t.rows.find(r => cleanText_(r.IDGuru) === idGuru && cleanText_(r.IDMapel) === idMapel && cleanText_(r.IDKelas) === idKelas && cleanText_(r.TahunPelajaran) === tahun && norm_(r.Semester) === norm_(semester) && cleanText_(r.IDPenugasan) !== id);
    if (duplicate) throw new Error('Penugasan dengan kombinasi guru, mapel, kelas, dan periode tersebut sudah ada.');
    const idx = id ? t.rows.findIndex(r => cleanText_(r.IDPenugasan) === id) : -1;
    if (id && idx < 0) throw new Error('Penugasan tidak ditemukan.');
    const newId = id || nextId_('GM', sh, 'IDPenugasan');
    const row = [newId, idGuru, idMapel, idKelas, tahun, semester, cleanText_(data.status || 'Aktif')];
    if (idx >= 0) sh.getRange(idx + 2, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return { success: true, message: id ? 'Penugasan diperbarui.' : 'Penugasan berhasil ditambahkan.', id: newId };
  });
}

function adminLocked_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return jsonResponse(callback()); }
  catch (err) { return jsonResponse({ success: false, message: err.message }); }
  finally { lock.releaseLock(); }
}

function findGuruByEmail_(email) {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Guru');
  return sheetObjectsByHeader_(sh).find(r => norm_(r.Email) === norm_(email)) || null;
}

function findById_(sh, idHeader, id) {
  if (!sh) return null;
  return sheetObjectsByHeader_(sh).find(r => cleanText_(r[idHeader]) === id) || null;
}

function sheetObjectsByHeader_(sh) {
  if (!sh) return [];
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(v => String(v).trim());
  return values.slice(1).filter(row => row.some(v => v !== '' && v !== null)).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i]);
    return obj;
  });
}

function readTable_(sh) {
  if (!sh) throw new Error('Sheet database tidak ditemukan. Jalankan setupMasterDatabase terlebih dahulu.');
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(v => String(v).trim());
  const rows = sheetObjectsByHeader_(sh);
  const col = {};
  headers.forEach((h, i) => col[h] = i);
  return { headers, rows, col };
}

function nextId_(prefix, sh, idHeader) {
  const rows = sheetObjectsByHeader_(sh);
  let max = 0;
  const re = new RegExp('^' + prefix + '(\\d+)$', 'i');
  rows.forEach(r => {
    const m = cleanText_(r[idHeader]).match(re);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return prefix + String(max + 1).padStart(3, '0');
}

function classKey_(nama, jurusan) { return norm_(nama) + '|' + norm_(jurusan); }
function norm_(v) { return cleanText_(v).toLowerCase().replace(/\s+/g, ' '); }
function cleanText_(v) { return String(v == null ? '' : v).trim().replace(/\s+/g, ' '); }



function perbaikiDatabaseMaster() {

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  const konfigurasi = {
    MataPelajaran: [
      "IDMapel",
      "NamaMapel",
      "Jurusan",
      "Status"
    ],

    Kelas: [
      "IDKelas",
      "NamaKelas",
      "Jurusan",
      "Status"
    ],

    GuruMapel: [
      "IDPenugasan",
      "IDGuru",
      "IDMapel",
      "IDKelas",
      "TahunPelajaran",
      "Semester",
      "Status"
    ],

    RekapTugas: [
      "IDRekap",
      "IDPenugasan",
      "NIS",
      "JumlahTugas",
      "TugasKurang",
      "TanggalUpdate"
    ]
  };

  // 1. Memastikan seluruh sheet dan header tersedia
  Object.entries(konfigurasi).forEach(([nama, headers]) => {

    let sh = ss.getSheetByName(nama);

    if (!sh) {
      sh = ss.insertSheet(nama);
    }

    const jumlahKolom = Math.max(
      sh.getLastColumn(),
      1
    );

    const headerLama = sh
      .getRange(1, 1, 1, jumlahKolom)
      .getDisplayValues()[0];

    const headerKosong = headerLama.every(
      nilai => String(nilai).trim() === ""
    );

    if (headerKosong) {

      sh.getRange(
        1,
        1,
        1,
        headers.length
      ).setValues([headers]);

      sh.setFrozenRows(1);

      console.log("HEADER DIBUAT:", nama);

    } else {

      console.log("HEADER SUDAH ADA:", nama);

    }

  });

  // 2. Migrasi kelas dari DataSiswa
  const siswa = ss.getSheetByName("DataSiswa");
  const kelasSheet = ss.getSheetByName("Kelas");

  if (!siswa || !kelasSheet) {
    throw new Error("Sheet DataSiswa atau Kelas tidak ditemukan.");
  }

  const dataSiswa = siswa.getDataRange().getValues();

  if (dataSiswa.length < 2) {
    console.log("Belum ada data siswa.");
    return;
  }

  const headerSiswa = dataSiswa[0].map(
    h => String(h).trim()
  );

  const idxKelas = headerSiswa.indexOf("Kelas");
  const idxJurusan = headerSiswa.indexOf("Jurusan");

  if (idxKelas === -1 || idxJurusan === -1) {
    throw new Error(
      "Kolom Kelas atau Jurusan tidak ditemukan di DataSiswa."
    );
  }

  // Membaca kelas yang sudah ada
  const dataKelas = kelasSheet.getDataRange().getValues();

  const kelasSudahAda = new Set();

  for (let i = 1; i < dataKelas.length; i++) {

    const nama = String(dataKelas[i][1] || "").trim();
    const jurusan = String(dataKelas[i][2] || "").trim();

    if (nama) {
      kelasSudahAda.add(
        (nama + "|" + jurusan).toLowerCase()
      );
    }

  }

  // Mengambil kelas unik dari siswa
  const kelasBaru = [];

  for (let i = 1; i < dataSiswa.length; i++) {

    const nama = String(
      dataSiswa[i][idxKelas] || ""
    ).trim();

    const jurusan = String(
      dataSiswa[i][idxJurusan] || ""
    ).trim();

    if (!nama) continue;

    const kunci = (
      nama + "|" + jurusan
    ).toLowerCase();

    if (kelasSudahAda.has(kunci)) continue;

    kelasSudahAda.add(kunci);

    kelasBaru.push([
      "KLS-" + Utilities.getUuid().slice(0, 8).toUpperCase(),
      nama,
      jurusan,
      "Aktif"
    ]);

  }

  // Menyimpan kelas baru
  if (kelasBaru.length > 0) {

    kelasSheet.getRange(
      kelasSheet.getLastRow() + 1,
      1,
      kelasBaru.length,
      4
    ).setValues(kelasBaru);

  }

  console.log(
    "JUMLAH KELAS BARU DIMIGRASIKAN:",
    kelasBaru.length
  );

  console.log(
    "PERBAIKAN DATABASE MASTER SELESAI."
  );

}

