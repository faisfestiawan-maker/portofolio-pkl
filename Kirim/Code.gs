// =========================================================
// KONFIGURASI
// =========================================================

const SPREADSHEET_ID =
  "1FPjBw0GfWgYyv_LBB-KSZGzjq3QvKB2-8NY8izNIXZY";

const DRIVE_FOLDER_ID =
  "1Gv3UmqOBqXMjh8yZhTDF1h83QB9Oby6Q";

const SHEET_PORTOFOLIO =
  "Portofolio";

const SHEET_SISWA =
  "DataSiswa";

const MAX_PHOTO = 8;


// =========================================================
// DO GET
// Digunakan untuk:
// - test
// - getSiswa
// - getAllSiswa
// - JSONP dari GitHub Pages
// =========================================================

function doGet(e) {

  try {

    const action =
      String(
        e.parameter.action || ""
      ).trim();

    const callback =
      String(
        e.parameter.callback || ""
      ).trim();

    let result;


    // -----------------------------------------------------
    // TEST
    // -----------------------------------------------------

    if (action === "test") {

      result = {

        success: true,

        message:
          "Apps Script aktif."

      };

    }


    // -----------------------------------------------------
    // GET SISWA
    // -----------------------------------------------------

    else if (action === "getSiswa") {

      result =
        getSiswa(
          e.parameter.nis
        );

    }


    // -----------------------------------------------------
    // GET SEMUA SISWA
    // -----------------------------------------------------

    else if (action === "getAllSiswa") {

      result =
        getAllSiswa();

    }


    // -----------------------------------------------------
    // ACTION TIDAK DIKENAL
    // -----------------------------------------------------

    else {

      result = {

        success: false,

        message:
          "Action tidak dikenal: " +
          action

      };

    }


    return createResponse(
      result,
      callback
    );


  } catch (error) {

    console.error(
      "doGet error:",
      error
    );


    return createResponse(
      {

        success: false,

        message:
          "Server error: " +
          error.message

      },

      e &&
      e.parameter
        ? e.parameter.callback
        : ""

    );

  }

}


// =========================================================
// DO POST
// =========================================================

function doPost(e) {

  try {

    console.log(
      "========== DO POST =========="
    );

    console.log(
      "Parameter yang diterima:"
    );

    console.log(
      JSON.stringify(
        e.parameter
      )
    );


    const action =
      String(
        e.parameter.action || ""
      ).trim();


    console.log(
      "Action: " +
      action
    );

    // =====================================================
    // LOGIN GURU
    // =====================================================

    if (
      action === "loginGuru"
    ) {

      return handleLoginGuru(
        e.parameter
      );

    }


    // =====================================================
    // DASHBOARD GURU
    // =====================================================

    if (
      action === "getDashboardGuru"
    ) {

      return handleGetDashboardGuru(
        e.parameter
      );

    }


    // -----------------------------------------------------
    // SUBMIT PORTOFOLIO
    // -----------------------------------------------------

    if (
      action === "submitPortofolio"
    ) {

      return handleSubmitPortofolio(
        e.parameter
      );

    }


    // -----------------------------------------------------
    // SUBMIT PDF
    // -----------------------------------------------------

    if (
      action === "submitPdf"
    ) {

      return handleSubmitPdf(
        e.parameter
      );

    }

    if (action === "getAllSiswa") {
    return createResponse(
        getAllSiswa()
    );
    }

    if (action === "getSiswa") {
    return createResponse(
        getSiswa(e.parameter.nis)
    );
    }

    if (action === "adminGetMasterData") {
      return handleAdminGetMasterData(e.parameter);
    }

    if (action === "adminSaveGuru") {
      return handleAdminSaveGuru(e.parameter);
    }

    if (action === "adminSaveMapel") {
      return handleAdminSaveMapel(e.parameter);
    }

    if (action === "adminSaveKelas") {
      return handleAdminSaveKelas(e.parameter);
    }

    if (action === "adminSavePenugasan") {
      return handleAdminSavePenugasan(e.parameter);
    }

    // -----------------------------------------------------
    // ACTION TIDAK DIKENAL
    // -----------------------------------------------------

    return jsonResponse({

      success: false,

      message:
        "Action tidak dikenal: " +
        action

    });


  } catch (error) {

    console.error(
      "doPost error:",
      error
    );


    return jsonResponse({

      success: false,

      message:
        "Server error: " +
        error.message

    });

  }

}

function normalizeText(value) {

  return String(
    value || ""
  )
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

}

// =====================================================
// LOGIN GURU
// =====================================================

function handleLoginGuru(data) {

  const email =
    normalizeText(
      data.email
    );

  const password =
    String(
      data.password || ""
    ).trim();


  if (
    !email ||
    !password
  ) {

    return jsonResponse({

      success: false,

      message:
        "Email dan password wajib diisi."

    });

  }


  const ss =
    SpreadsheetApp.openById(
      SPREADSHEET_ID
    );

  const sheet =
    ss.getSheetByName(
      "Guru"
    );


  if (!sheet) {

    return jsonResponse({

      success: false,

      message:
        "Sheet Guru tidak ditemukan."

    });

  }


  const values =
    sheet
      .getDataRange()
      .getValues();


  if (
    values.length < 2
  ) {

    return jsonResponse({

      success: false,

      message:
        "Data guru belum tersedia."

    });

  }


  const headers =
    values[0].map(
      function(header) {

        return String(
          header
        ).trim();

      }
    );


  const rows =
    values.slice(1);


  const indexNama =
    headers.indexOf(
      "Nama"
    );

  const indexPassword =
    headers.indexOf(
      "Password"
    );

  const indexEmail =
    headers.indexOf(
      "Email"
    );

  const indexJurusan =
    headers.indexOf(
      "Jurusan"
    );

  const indexRole =
    headers.indexOf(
      "Role"
    );

  const indexStatus =
    headers.indexOf(
      "Status"
    );


  if (
    indexNama === -1 ||
    indexPassword === -1 ||
    indexEmail === -1 ||
    indexJurusan === -1 ||
    indexRole === -1 ||
    indexStatus === -1
  ) {

    return jsonResponse({

      success: false,

      message:
        "Header pada sheet Guru tidak sesuai."

    });

  }


  const guru =
    rows.find(
      function(row) {

        const rowEmail =
          normalizeText(
            row[indexEmail]
          );

        const rowPassword =
          String(
            row[indexPassword] || ""
          ).trim();

        const rowStatus =
          normalizeText(
            row[indexStatus]
          );


        return (

          rowEmail === email &&

          rowPassword === password &&

          rowStatus === "aktif"

        );

      }
    );


  if (!guru) {

    return jsonResponse({

      success: false,

      message:
        "Email atau password salah, atau akun tidak aktif."

    });

  }

    // MEMBUAT DATA SESSION LOGIN
    const loginUser = {
      id: String(guru[headers.indexOf("ID")] || "").trim(),
      nama: String(guru[indexNama] || "").trim(),
      email: String(guru[indexEmail] || "").trim(),
      role: String(guru[indexRole] || "").trim()
    };

// MEMBUAT TOKEN SESSION
const sessionToken = createGuruSession_(loginUser);

  return jsonResponse({

    success: true,

    message:
      "Login guru berhasil.",

    data: {

      nama:
        String(
          guru[indexNama] || ""
        ).trim(),

      email:
        String(
          guru[indexEmail] || ""
        ).trim(),

      jurusan:
        String(
          guru[indexJurusan] || ""
        ).trim(),

      role:
        String(
          guru[indexRole] || ""
        ).trim(),

      status:
        String(
          guru[indexStatus] || ""
        ).trim(),

    // TOKEN SESSION
    sessionToken: sessionToken

    }

  });

}


// =====================================================
// DASHBOARD GURU
// =====================================================

function handleGetDashboardGuru(data) {

  const email =
    normalizeText(
      data.email
    );


  if (!email) {

    return jsonResponse({

      success: false,

      message:
        "Email guru tidak ditemukan."

    });

  }


  const ss =
    SpreadsheetApp.openById(
      SPREADSHEET_ID
    );


  const sheetGuru =
    ss.getSheetByName(
      "Guru"
    );

  const sheetSiswa =
    ss.getSheetByName(
      "DataSiswa"
    );


  if (
    !sheetGuru ||
    !sheetSiswa
  ) {

    return jsonResponse({

      success: false,

      message:
        "Sheet Guru atau DataSiswa tidak ditemukan."

    });

  }


  // -----------------------------------------------------
  // CARI DATA GURU BERDASARKAN EMAIL
  // -----------------------------------------------------

  const guruValues =
    sheetGuru
      .getDataRange()
      .getValues();


  const guruHeaders =
    guruValues[0].map(
      function(header) {

        return String(
          header
        ).trim();

      }
    );


  const guruRows =
    guruValues.slice(1);


  const guruEmailIndex =
    guruHeaders.indexOf(
      "Email"
    );

  const guruNamaIndex =
    guruHeaders.indexOf(
      "Nama"
    );

  const guruStatusIndex =
    guruHeaders.indexOf(
      "Status"
    );


  const guru =
    guruRows.find(
      function(row) {

        return (

          normalizeText(
            row[guruEmailIndex]
          ) === email &&

          normalizeText(
            row[guruStatusIndex]
          ) === "aktif"

        );

      }
    );


  if (!guru) {

    return jsonResponse({

      success: false,

      message:
        "Akun guru tidak ditemukan atau tidak aktif."

    });

  }


  const namaGuru =
    String(
      guru[guruNamaIndex] || ""
    ).trim();


  // -----------------------------------------------------
  // AMBIL DATA SISWA
  // -----------------------------------------------------

  const siswaValues =
    sheetSiswa
      .getDataRange()
      .getValues();


  if (
    siswaValues.length < 2
  ) {

    return jsonResponse({

      success: true,

      message:
        "Belum ada data siswa.",

      data: {

        guru: {

          nama: namaGuru

        },

        statistik: {

          jumlahSiswa: 0

        },

        siswa: []

      }

    });

  }


  const siswaHeaders =
    siswaValues[0].map(
      function(header) {

        return String(
          header
        ).trim();

      }
    );


  const siswaRows =
    siswaValues.slice(1);


  const indexNIS =
    siswaHeaders.indexOf(
      "NIS"
    );

  const indexNama =
    siswaHeaders.indexOf(
      "Nama"
    );

  const indexKelas =
    siswaHeaders.indexOf(
      "Kelas"
    );

  const indexJurusan =
    siswaHeaders.indexOf(
      "Jurusan"
    );

  const indexTempatPKL =
    siswaHeaders.indexOf(
      "Tempat PKL"
    );

  const indexTahun =
    siswaHeaders.indexOf(
      "Tahun"
    );

  const indexGuruPembimbing =
    siswaHeaders.indexOf(
      "Guru Pembimbing"
    );


  if (
    indexNIS === -1 ||
    indexNama === -1 ||
    indexKelas === -1 ||
    indexJurusan === -1 ||
    indexTempatPKL === -1 ||
    indexTahun === -1 ||
    indexGuruPembimbing === -1
  ) {

    return jsonResponse({

      success: false,

      message:
        "Header pada sheet DataSiswa tidak sesuai."

    });

  }


  const siswaBimbingan =
    siswaRows
      .filter(
        function(row) {

          return (

            normalizeText(
              row[indexGuruPembimbing]
            ) === normalizeText(
              namaGuru
            )

          );

        }
      )
      .map(
        function(row) {

          return {

            nis:
              String(
                row[indexNIS] || ""
              ).trim(),

            nama:
              String(
                row[indexNama] || ""
              ).trim(),

            kelas:
              String(
                row[indexKelas] || ""
              ).trim(),

            jurusan:
              String(
                row[indexJurusan] || ""
              ).trim(),

            tempatPKL:
              String(
                row[indexTempatPKL] || ""
              ).trim(),

            tahun:
              String(
                row[indexTahun] || ""
              ).trim(),

            guruPembimbing:
              String(
                row[indexGuruPembimbing] || ""
              ).trim()

          };

        }
      );

    const portfolioMap = getPortfolioMap_();

    const siswaBimbinganDenganPortfolio =
        siswaBimbingan.map(function (siswa) {

            const portfolio =
                portfolioMap[String(siswa.nis).trim()] || {};

            return {
                ...siswa,

                pdf:
                    portfolio.pdf || "",

                portofolio:
                    portfolio.portofolio || "",

                statusPdf:
                    portfolio.statusPdf || "",

                statusPortofolio:
                    portfolio.statusPortofolio || ""
            };

        });


  return jsonResponse({

    success: true,

    message:
      "Data dashboard guru berhasil diambil.",

    data: {

      guru: {

        nama: namaGuru,

        email:
          String(
            guru[guruEmailIndex] || ""
          ).trim()

      },

      statistik: {

        jumlahSiswa:
          siswaBimbingan.length

      },

      siswa:
          siswaBimbinganDenganPortfolio

    }

  });

}




// =========================================================
// GET DATA SISWA BERDASARKAN NIS
// =========================================================

function getSiswa(nis) {

  nis =
    String(
      nis || ""
    ).trim();


  if (!nis) {

    return {

      success: false,

      message:
        "NIS belum diberikan."

    };

  }


  try {

    const ss =
      SpreadsheetApp.openById(
        SPREADSHEET_ID
      );


    const sheet =
      ss.getSheetByName(
        SHEET_SISWA
      );


    if (!sheet) {

      return {

        success: false,

        message:
          "Sheet DataSiswa tidak ditemukan."

      };

    }


    const data =
      sheet
        .getDataRange()
        .getValues();


    if (
      data.length < 2
    ) {

      return {

        success: false,

        message:
          "Data siswa masih kosong."

      };

    }


    const headers =
      data[0].map(
        function(header) {

          return String(
            header || ""
          ).trim();

        }
      );


    const nisIndex =
      findHeaderIndex(
        headers,
        [
          "NIS",
          "nis"
        ]
      );


    if (
      nisIndex === -1
    ) {

      return {

        success: false,

        message:
          "Kolom NIS tidak ditemukan."

      };

    }


    for (
      let i = 1;
      i < data.length;
      i++
    ) {

      const nisData =
        String(
          data[i][nisIndex] || ""
        ).trim();


      if (
        nisData === nis
      ) {

        const siswa = {};


        headers.forEach(
          function(
            header,
            index
          ) {

            siswa[header] =
              data[i][index];

          }
        );


        return {

          success: true,

          data: {

            nis:
              getValueFromRow(
                siswa,
                [
                  "NIS",
                  "nis"
                ]
              ),

            nama:
              getValueFromRow(
                siswa,
                [
                  "Nama",
                  "nama"
                ]
              ),

            kelas:
              getValueFromRow(
                siswa,
                [
                  "Kelas",
                  "kelas"
                ]
              ),

            jurusan:
              getValueFromRow(
                siswa,
                [
                  "Jurusan",
                  "jurusan"
                ]
              ),

            tempatPKL:
              getValueFromRow(
                siswa,
                [
                  "Tempat PKL",
                  "TempatPKL",
                  "tempatPKL",
                  "Tempat Pkl"
                ]
              ),

            tahun:
              getValueFromRow(
                siswa,
                [
                  "Tahun",
                  "tahun",
                  "Tahun Ajaran"
                ]
              )

          }

        };

      }

    }


    return {

      success: false,

      message:
        "Data siswa dengan NIS " +
        nis +
        " tidak ditemukan."

    };


  } catch (error) {

    console.error(
      "getSiswa error:",
      error
    );


    return {

      success: false,

      message:
        "Gagal mengambil data siswa: " +
        error.message

    };

  }

}


// =========================================================
// GET SEMUA SISWA
// =========================================================

function getAllSiswa() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    const sheet = ss.getSheetByName(SHEET_SISWA);

    if (!sheet) {
      return {
        success: false,
        message: "Sheet DataSiswa tidak ditemukan."
      };
    }

    const data = sheet.getDataRange().getValues();

    if (data.length < 2) {
      return {
        success: true,
        data: []
      };
    }

    const headers = data[0].map(function(header) {
      return String(header || "").trim();
    });

    // Ambil seluruh data Portofolio
    const portfolioMap = getPortfolioMap_();

    const result = [];

    for (let i = 1; i < data.length; i++) {

      const row = {};

      headers.forEach(function(header, index) {
        row[header] = data[i][index];
      });

      // Ambil NIS dari DataSiswa
      const nis = String(
        row.NIS ??
        row.nis ??
        row["NIS Siswa"] ??
        ""
      ).trim();

      // Ambil data PDF berdasarkan NIS
      const portfolio =
        portfolioMap[nis] || {};

      row.pdf =
        portfolio.pdf || "";

      row.portofolio =
        portfolio.portofolio || "";

      row.statusPdf =
        portfolio.statusPdf || "";

      row.statusPortofolio =
        portfolio.statusPortofolio || "";

      result.push(row);
    }

    return {
      success: true,
      data: result
    };

  } catch (error) {

    console.error(
      "getAllSiswa error:",
      error
    );

    return {
      success: false,
      message:
        "Gagal mengambil data siswa: " +
        error.message
    };
  }
}


// =========================================================
// SUBMIT PORTOFOLIO
// =========================================================

function handleSubmitPortofolio(
  params
) {

  const nis =
    String(
      params.nis || ""
    ).trim();


  const nama =
    String(
      params.nama || ""
    ).trim();


  if (!nis) {

    return jsonResponse({

      success: false,

      message:
        "NIS wajib diisi."

    });

  }


  if (!nama) {

    return jsonResponse({

      success: false,

      message:
        "Nama wajib diisi."

    });

  }


  // -------------------------------------------------------
  // AMBIL DATA BIODATA
  // -------------------------------------------------------

  const kelas =
    String(
      params.kelas || ""
    ).trim();


  const tempatPKL =
    String(
      params.tempatPKL || ""
    ).trim();


  const tahun =
    String(
      params.tahun || ""
    ).trim();


  const tempatTanggalLahir =
    String(
      params.tempatTanggalLahir ||
      ""
    ).trim();


  const jenisKelamin =
    String(
      params.jenisKelamin ||
      ""
    ).trim();


  const agama =
    String(
      params.agama || ""
    ).trim();


  const statusPerkawinan =
    String(
      params.statusPerkawinan ||
      ""
    ).trim();


  const alamat =
    String(
      params.alamat || ""
    ).trim();


  const kota =
    String(
      params.kota || ""
    ).trim();

  const noHp =
    String(
      params.noHp || ""
    ).trim();


  const email =
    String(
      params.email || ""
    ).trim();


  const hobi =
    String(
      params.hobi || ""
    ).trim();


  const tentangSaya =
    String(
      params.tentangSaya || ""
    ).trim();


  const riwayatPendidikan =
    String(
      params.riwayatPendidikan ||
      ""
    ).trim();


  const pengalamanOrganisasi =
    String(
      params.pengalamanOrganisasi ||
      ""
    ).trim();


  const pengalamanKerja =
    String(
      params.pengalamanKerja ||
      ""
    ).trim();


  const keahlian =
    String(
      params.keahlian || ""
    ).trim();


  // -------------------------------------------------------
  // PARSE FOTO BASE64
  // -------------------------------------------------------

  const fotoRaw =
    params.foto || "";


  let fotoList = [];


  try {

    if (fotoRaw) {

      fotoList =
        JSON.parse(
          fotoRaw
        );

    }

  } catch (error) {

    console.error(
      "Gagal parse foto:",
      error
    );


    return jsonResponse({

      success: false,

      message:
        "Format data foto tidak valid."

    });

  }


  if (
    !Array.isArray(fotoList)
  ) {

    fotoList = [];

  }


  if (
    fotoList.length > MAX_PHOTO
  ) {

    fotoList =
      fotoList.slice(
        0,
        MAX_PHOTO
      );

  }


  // -------------------------------------------------------
  // FOLDER SISWA
  // -------------------------------------------------------

  const folder =
    getOrCreateStudentFolder(
      nis,
      nama
    );


  const fotoUrls = [];

  const fotoDescriptions = [];


  // -------------------------------------------------------
  // UPLOAD 8 FOTO
  // -------------------------------------------------------

  for (
    let i = 0;
    i < MAX_PHOTO;
    i++
  ) {

    const item =
      fotoList[i];


    if (!item) {

      fotoUrls.push("");

      fotoDescriptions.push("");

      continue;

    }


    const base64 =
      String(
        item.data || ""
      )
      .replace(
        /^data:image\/[a-zA-Z0-9.+-]+;base64,/,
        ""
      );


    const mimeType =
      String(
        item.mimeType ||
        "image/jpeg"
      );


    const originalName =
      String(
        item.namaFile ||
        "foto_" +
        (i + 1) +
        ".jpg"
      );


    const safeName =
      nis +
      "_foto_" +
      (i + 1) +
      "_" +
      sanitizeFileName(
        originalName
      );


    const deskripsi =
      String(
        item.deskripsi || ""
      );


    if (!base64) {

      fotoUrls.push("");

      fotoDescriptions.push(
        deskripsi
      );

      continue;

    }


    try {

      const bytes =
        Utilities.base64Decode(
          base64
        );


      const blob =
        Utilities.newBlob(
          bytes,
          mimeType,
          safeName
        );


      const file =
        folder.createFile(
          blob
        );


      const url =
        file.getUrl();


      fotoUrls.push(
        url
      );


      fotoDescriptions.push(
        deskripsi
      );


    } catch (uploadError) {

      console.error(
        "Gagal upload Foto " +
        (i + 1) +
        ": " +
        uploadError.message
      );


      fotoUrls.push("");

      fotoDescriptions.push(
        deskripsi
      );

    }

  }


  // -------------------------------------------------------
  // BANGUN ROW A-AM
  // -------------------------------------------------------

  const rowValues =
    buildPortfolioRow({

      nis:
        nis,

      nama:
        nama,

      kelas:
        kelas,

      tempatPKL:
        tempatPKL,

      tahun:
        tahun,

      tempatTanggalLahir:
        tempatTanggalLahir,

      jenisKelamin:
        jenisKelamin,

      agama:
        agama,

      statusPerkawinan:
        statusPerkawinan,

      alamat:
        alamat,

      kota:
        kota,

      noHp:
        noHp,

      email:
        email,

      hobi:
        hobi,

      tentangSaya:
        tentangSaya,

      riwayatPendidikan:
        riwayatPendidikan,

      pengalamanOrganisasi:
        pengalamanOrganisasi,

      pengalamanKerja:
        pengalamanKerja,

      keahlian:
        keahlian,

      fotoUrls:
        fotoUrls,

      fotoDescriptions:
        fotoDescriptions,

      pdfUrl:
        params.pdfUrl || "",

      status:
        "Tersimpan"

    });


  const sheet =
    getPortfolioSheet();


  const rowIndex =
    findRowByNis(
      sheet,
      nis
    );


  if (rowIndex) {

    sheet
      .getRange(
        rowIndex,
        1,
        1,
        rowValues.length
      )
      .setValues([
        rowValues
      ]);

  } else {

    sheet.appendRow(
      rowValues
    );

  }


  return jsonResponse({

    success: true,

    message:
      "Portofolio berhasil disimpan.",

    data: {

      jumlahFoto:
        fotoUrls.filter(
          function(url) {
            return !!url;
          }
        ).length,

      foto:
        fotoUrls,

      status:
        "Tersimpan"

    }

  });

}

// =========================================================
// BANGUN ROW A-AM
// =========================================================

function buildPortfolioRow(data) {

  // A-AM = 39 kolom
  const row =
    new Array(39).fill("");


  // A = ID
  row[0] =
    "PKL-" +
    Utilities.getUuid();


  // B = Timestamp
  row[1] =
    new Date();


  // C = NIS
  row[2] =
    data.nis || "";


  // D = Nama
  row[3] =
    data.nama || "";


  // E = Kelas
  row[4] =
    data.kelas || "";


  // F = Tempat PKL
  row[5] =
    data.tempatPKL || "";


  // G = Tahun
  row[6] =
    data.tahun || "";


  // H = Tempat / Tanggal lahir
  row[7] =
    data.tempatTanggalLahir || "";


  // I = Jenis Kelamin
  row[8] =
    data.jenisKelamin || "";


  // J = Agama
  row[9] =
    data.agama || "";


  // K = Status Perkawinan
  row[10] =
    data.statusPerkawinan || "";


  // L = Alamat
  row[11] =
    data.alamat || "";


  // M = Kota
  row[12] =
    data.kota || "";


  // N = Nomor HP
  row[13] =
    data.noHp || "";


  // O = Email
  row[14] =
    data.email || "";


  // P = Hobi
  row[15] =
    data.hobi || "";


  // Q = Tentang saya
  row[16] =
    data.tentangSaya || "";


  // R = Riwayat pendidikan
  row[17] =
    data.riwayatPendidikan || "";


  // S = Pengalaman organisasi
  row[18] =
    data.pengalamanOrganisasi || "";


  // T = Pengalaman kerja
  row[19] =
    data.pengalamanKerja || "";


  // U = Keahlian
  row[20] =
    data.keahlian || "";


  // -----------------------------------------------------
  // FOTO DAN DESKRIPSI
  // -----------------------------------------------------

  // V = Foto 1
  // W = Deskripsi 1
  // X = Foto 2
  // Y = Deskripsi 2
  // ...
  // AI = Foto 8
  // AJ = Deskripsi 8

  for (
    let i = 0;
    i < MAX_PHOTO;
    i++
  ) {

    const fotoIndex =
      21 + (i * 2);

    const deskripsiIndex =
      22 + (i * 2);


    row[fotoIndex] =
      data.fotoUrls[i] || "";


    row[deskripsiIndex] =
      data.fotoDescriptions[i] || "";

  }


  // -----------------------------------------------------
  // PDF DAN STATUS
  // -----------------------------------------------------

  // AK = kolom 37
  // AL = kolom 38
  // AM = kolom 39

  // AL = PDF
  row[37] =
    data.pdfUrl || "";


  // AM = Status
  row[38] =
    data.status || "Tersimpan";


  return row;

}

// =========================================================
// SUBMIT PDF
// =========================================================

function handleSubmitPdf(params) {

  try {

    console.log("========== MULAI SUBMIT PDF ==========");

    const nis =
      String(
        params.nis || ""
      ).trim();

    const nama =
      String(
        params.nama || ""
      ).trim();

    const pdfData =
      String(
        params.pdfData || ""
      ).trim();

    const pdfName =
      String(
        params.pdfName ||
        nis + "_portofolio.pdf"
      ).trim();


    console.log("NIS: " + nis);
    console.log("Nama: " + nama);
    console.log("Nama PDF: " + pdfName);
    console.log("Panjang pdfData: " + pdfData.length);


    // -----------------------------------------------------
    // VALIDASI NIS
    // -----------------------------------------------------

    if (!nis) {

      return jsonResponse({

        success: false,

        message:
          "NIS wajib diisi."

      });

    }


    // -----------------------------------------------------
    // VALIDASI PDF
    // -----------------------------------------------------

    if (!pdfData) {

      return jsonResponse({

        success: false,

        message:
          "pdfData kosong. Frontend belum mengirim data PDF."

      });

    }


    if (pdfData.length < 100) {

      return jsonResponse({

        success: false,

        message:
          "Data PDF terlalu pendek atau tidak valid."

      });

    }


    // -----------------------------------------------------
    // BERSIHKAN PREFIX BASE64
    // -----------------------------------------------------

    const base64 =
      pdfData
        .replace(
          /^data:application\/pdf;base64,/,
          ""
        )
        .replace(
          /^data:application\/octet-stream;base64,/,
          ""
        )
        .replace(
          /^data:application\/x-pdf;base64,/,
          ""
        )
        .trim();


    console.log(
      "Panjang Base64 setelah dibersihkan: " +
      base64.length
    );


    if (!base64) {

      return jsonResponse({

        success: false,

        message:
          "Base64 PDF kosong setelah prefix dibersihkan."

      });

    }


    // -----------------------------------------------------
    // VALIDASI AWAL FILE PDF
    // -----------------------------------------------------

    const decodedBytes =
      Utilities.base64Decode(
        base64
      );


    console.log(
      "Jumlah byte PDF: " +
      decodedBytes.length
    );


    if (
      decodedBytes.length === 0
    ) {

      return jsonResponse({

        success: false,

        message:
          "Hasil decode PDF kosong."

      });

    }


    // -----------------------------------------------------
    // CARI FOLDER SISWA
    // -----------------------------------------------------

    const folder =
      getOrCreateStudentFolder(
        nis,
        nama
      );


    console.log(
      "Folder siswa: " +
      folder.getName()
    );


    // -----------------------------------------------------
    // BUAT FILE PDF
    // -----------------------------------------------------

    const blob =
      Utilities.newBlob(
        decodedBytes,
        "application/pdf",
        sanitizeFileName(
          pdfName
        )
      );


    const file =
      folder.createFile(
        blob
      );


    const pdfUrl =
      file.getUrl();


    console.log(
      "PDF berhasil dibuat: " +
      pdfUrl
    );


    // -----------------------------------------------------
    // CARI BARIS PORTOFOLIO
    // -----------------------------------------------------

    const sheet =
      getPortfolioSheet();


    const rowIndex =
      findRowByNis(
        sheet,
        nis
      );


    console.log(
      "Baris portofolio: " +
      rowIndex
    );


    if (!rowIndex) {

      return jsonResponse({

        success: false,

        message:
          "PDF sudah dibuat di Drive, tetapi baris portofolio dengan NIS " +
          nis +
          " tidak ditemukan."

      });

    }


    // -----------------------------------------------------
    // SIMPAN LINK PDF KE KOLOM AL
    // -----------------------------------------------------

    // AL = kolom 38
    sheet
      .getRange(
        rowIndex,
        38
      )
      .setValue(
        pdfUrl
      );


    // -----------------------------------------------------
    // SIMPAN STATUS KE KOLOM AM
    // -----------------------------------------------------

    // AM = kolom 39
    sheet
      .getRange(
        rowIndex,
        39
      )
      .setValue(
        "PDF tersimpan"
      );


    SpreadsheetApp.flush();


    console.log(
      "Link PDF disimpan ke AL."
    );


    return jsonResponse({

      success: true,

      message:
        "PDF berhasil disimpan ke Google Drive.",

      pdfUrl:
        pdfUrl,

      rowIndex:
        rowIndex

    });


  } catch (error) {

    console.error(
      "handleSubmitPdf error:",
      error
    );


    return jsonResponse({

      success: false,

      message:
        "Gagal menyimpan PDF: " +
        error.message

    });

  }

}

// =========================================================
// SHEET PORTOFOLIO
// =========================================================

function getPortfolioSheet() {

  const ss =
    SpreadsheetApp.openById(
      SPREADSHEET_ID
    );


  let sheet =
    ss.getSheetByName(
      SHEET_PORTOFOLIO
    );


  if (!sheet) {

    sheet =
      ss.insertSheet(
        SHEET_PORTOFOLIO
      );

  }


  // -------------------------------------------------------
  // HEADER A-AO
  // -------------------------------------------------------

  const headers = [

    "ID",
    "Timestamp",
    "NIS",
    "Nama",
    "Kelas",
    "Tempat PKL",
    "Tahun",
    "Tempat / Tanggal lahir",
    "Jenis Kelamin",
    "Agama",
    "Status Perkawinan",
    "Alamat",
    "Kota",
    "Nomor HP",
    "Email",
    "Hobi",
    "Tentang saya",
    "Riawayat pendidikan",
    "Pengalaman organisasi",
    "Pengalaman kerja",
    "Keahlian",

    "Foto 1",
    "Deskripsi 1",

    "Foto 2",
    "Deskripsi 2",

    "Foto 3",
    "Deskripsi 3",

    "Foto 4",
    "Deskripsi 4",

    "Foto 5",
    "Deskripsi 5",

    "Foto 6",
    "Deskripsi 6",

    "Foto 7",
    "Deskripsi 7",

    "Foto 8",
    "Deskripsi 8",

    "PDF",
    "Status"

  ];


  // -------------------------------------------------------
  // Jika sheet kosong, buat header
  // -------------------------------------------------------

  if (
    sheet.getLastRow() === 0
  ) {

    sheet
      .getRange(
        1,
        1,
        1,
        headers.length
      )
      .setValues([
        headers
      ]);

  }


  return sheet;

}


// =========================================================
// CARI DATA SISWA BERDASARKAN NIS
// =========================================================

function findRowByNis(
  sheet,
  nis
) {

  const lastRow =
    sheet.getLastRow();


  if (
    lastRow < 2
  ) {

    return null;

  }


  const data =
    sheet
      .getRange(
        2,
        3,
        lastRow - 1,
        1
      )
      .getValues();


  for (
    let i = 0;
    i < data.length;
    i++
  ) {

    if (
      String(
        data[i][0] || ""
      ).trim() ===
      String(nis).trim()
    ) {

      return i + 2;

    }

  }


  return null;

}


// =========================================================
// FOLDER SISWA
// =========================================================

function getOrCreateStudentFolder(
  nis,
  nama
) {

  const root =
    DriveApp.getFolderById(
      DRIVE_FOLDER_ID
    );


  const folderName =
    nis +
    "_" +
    sanitizeName(
      nama || "siswa"
    );


  const folders =
    root.getFoldersByName(
      folderName
    );


  if (
    folders.hasNext()
  ) {

    return folders.next();

  }


  return root.createFolder(
    folderName
  );

}


// =========================================================
// SANITASI NAMA FOLDER
// =========================================================

function sanitizeName(
  value
) {

  return String(
    value || "siswa"
  )
  .replace(
    /[^a-zA-Z0-9 _-]/g,
    ""
  )
  .trim()
  .slice(
    0,
    80
  ) ||
  "siswa";

}


// =========================================================
// SANITASI NAMA FILE
// =========================================================

function sanitizeFileName(
  name
) {

  return String(
    name || "file"
  )
  .replace(
    /[\\/:*?"<>|]/g,
    "_"
  )
  .replace(
    /\s+/g,
    "_"
  );

}


// =========================================================
// FIND HEADER
// =========================================================

function findHeaderIndex(
  headers,
  possibleNames
) {

  for (
    let i = 0;
    i < headers.length;
    i++
  ) {

    const current =
      String(
        headers[i] || ""
      )
      .trim()
      .toLowerCase();


    for (
      let j = 0;
      j < possibleNames.length;
      j++
    ) {

      const target =
        String(
          possibleNames[j]
        )
        .trim()
        .toLowerCase();


      if (
        current === target
      ) {

        return i;

      }

    }

  }


  return -1;

}


// =========================================================
// GET VALUE DARI OBJECT
// =========================================================

function getValueFromRow(
  object,
  possibleNames
) {

  for (
    let i = 0;
    i < possibleNames.length;
    i++
  ) {

    const key =
      possibleNames[i];


    if (
      Object.prototype.hasOwnProperty.call(
        object,
        key
      )
    ) {

      return object[key];

    }

  }


  return "";

}


// =========================================================
// RESPONSE JSON / JSONP
// =========================================================

function createResponse(
  data,
  callback
) {

  const json =
    JSON.stringify(
      data
    );


  // -------------------------------------------------------
  // JSONP
  // -------------------------------------------------------

  if (
    callback
  ) {

    return ContentService
      .createTextOutput(
        callback +
        "(" +
        json +
        ");"
      )
      .setMimeType(
        ContentService.MimeType.JAVASCRIPT
      );

  }


  // -------------------------------------------------------
  // JSON
  // -------------------------------------------------------

  return ContentService
    .createTextOutput(
      json
    )
    .setMimeType(
      ContentService.MimeType.JSON
    );

}


// =========================================================
// RESPONSE JSON BIASA
// =========================================================

function jsonResponse(
  obj
) {

  return ContentService
    .createTextOutput(
      JSON.stringify(
        obj
      )
    )
    .setMimeType(
      ContentService.MimeType.JSON
    );

}


function normalizeKey_(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findColumnIndex_(headers, possibleNames) {
  const normalizedHeaders = headers.map(normalizeKey_);

  for (const name of possibleNames) {
    const index = normalizedHeaders.indexOf(normalizeKey_(name));

    if (index !== -1) {
      return index;
    }
  }

  return -1;
}

function sheetToObjects_(sheet) {
  const values = sheet.getDataRange().getValues();

  if (!values || values.length < 2) {
    return [];
  }

  const headers = values[0];

  return values.slice(1).map(row => {
    const obj = {};

    headers.forEach((header, index) => {
      obj[String(header).trim()] = row[index];
    });

    return obj;
  });
}


function getPortfolioMap_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // GANTI sesuai nama sheet portofolio Anda
  const sheet = ss.getSheetByName("Portofolio");

  if (!sheet) {
    throw new Error("Sheet Portofolio tidak ditemukan.");
  }

  const records = sheetToObjects_(sheet);
  const portfolioMap = {};

  records.forEach(record => {
    const nis = String(
      record.NIS ??
      record.nis ??
      record["NIS Siswa"] ??
      ""
    ).trim();

    if (!nis) {
      return;
    }

    const pdf = String(
      record.PDF ??
      record.pdf ??
      record["Link PDF"] ??
      record["Link PDF Portofolio"] ??
      ""
    ).trim();

    const status = String(
      record.Status ??
      record.status ??
      record["Status PDF"] ??
      ""
    ).trim();

    portfolioMap[nis] = {
      pdf: pdf,
      portofolio: pdf,
      statusPdf: status,
      statusPortofolio: status
    };
  });

  return portfolioMap;
}


