/**
 * =========================================================
 * PORTOFOLIO PKL
 * API CLIENT
 * =========================================================
 *
 * File ini menangani komunikasi antara:
 *
 * GitHub Pages
 *       ↓
 * Google Apps Script Web App
 *
 * Untuk GET kita menggunakan JSONP agar tidak
 * terkendala CORS pada Google Apps Script.
 */


/* =========================================================
   KONFIGURASI API
========================================================= */

/*
 * GANTI URL DI BAWAH INI DENGAN URL WEB APP
 * GOOGLE APPS SCRIPT ANDA.
 *
 * Contoh:
 *
 * https://script.google.com/macros/s/XXXXXXXXXXXX/exec
 */

const API_URL =
    "https://script.google.com/macros/s/AKfycbwWQy58CPmLp6Oy5s0b2Ki5X6TDiAgqxqAd9SV-5dN33sWoy4dyPmnR26xeaxqm8x-LvA/exec";

const PLACEHOLDER_API_URL =
    "https://script.google.com/macros/s/XXXXXXXXXXXX/exec";


/* =========================================================
   CEK URL API
========================================================= */

function validateApiUrl() {

    const configuredUrl =
        String(API_URL || "").trim();

    if (
        !configuredUrl ||
        configuredUrl === PLACEHOLDER_API_URL ||
        configuredUrl.includes("XXXXXXXXXXXX")
    ) {

        console.error(
            "API_URL belum dikonfigurasi."
        );

        throw new Error(
            "URL Google Apps Script belum dikonfigurasi."
        );

    }

}


/* =========================================================
   JSONP REQUEST
========================================================= */

/**
 * Mengirim GET request menggunakan JSONP.
 *
 * Contoh:
 *
 * apiGet("getSiswa", {
 *     nis: "12345"
 * });
 *
 */

function apiGet(action, params = {}) {

    return new Promise(
        function (resolve, reject) {

            try {

                validateApiUrl();


                /*
                 * Membuat nama callback unik
                 */
                const callbackName =
                    "pklCallback_" +
                    Date.now() +
                    "_" +
                    Math.floor(
                        Math.random() * 100000
                    );


                /*
                 * Membuat element script
                 */
                const script =
                    document.createElement("script");


                /*
                 * Timeout request
                 */
                const timeout =
                    setTimeout(
                        function () {

                            cleanup();

                            reject(
                                new Error(
                                    "Request API timeout."
                                )
                            );

                        },
                        15000
                    );


                /*
                 * Membersihkan callback dan script
                 */
                function cleanup() {

                    clearTimeout(timeout);


                    if (
                        window[callbackName]
                    ) {

                        delete window[
                            callbackName
                        ];

                    }


                    if (
                        script &&
                        script.parentNode
                    ) {

                        script.parentNode.removeChild(
                            script
                        );

                    }

                }


                /*
                 * Callback JSONP
                 */
                window[callbackName] =
                    function (data) {

                        cleanup();

                        resolve(data);

                    };


                /*
                 * URL parameter
                 */
                const query =
                    new URLSearchParams();


                query.append(
                    "action",
                    action
                );


                /*
                 * Tambahkan parameter lainnya
                 */
                Object.keys(params)
                    .forEach(
                        function (key) {

                            const value =
                                params[key];


                            if (
                                value !== undefined &&
                                value !== null
                            ) {

                                query.append(
                                    key,
                                    value
                                );

                            }

                        }
                    );


                /*
                 * Tambahkan callback
                 */
                query.append(
                    "callback",
                    callbackName
                );


                /*
                 * URL lengkap
                 */
                script.src =
                    API_URL +
                    "?" +
                    query.toString();


                /*
                 * Jika script gagal dimuat
                 */
                script.onerror =
                    function () {

                        cleanup();

                        reject(
                            new Error(
                                "Tidak dapat menghubungi Google Apps Script."
                            )
                        );

                    };


                /*
                 * Masukkan script ke halaman
                 */
                document.body.appendChild(
                    script
                );

            } catch (error) {

                reject(error);

            }

        }
    );

}


/* =========================================================
   POST REQUEST
========================================================= */


/* =========================================================
   POST REQUEST
========================================================= */

async function apiPost(
    action,
    payload = {},
    options = {}
) {

    validateApiUrl();

    if (!action || typeof action !== "string") {
        throw new Error("Action API tidak valid.");
    }

    const currentAction = action.trim();

    // Salin payload agar data asli tidak berubah
    const cleanPayload = { ...payload };

    // Daftar action khusus administrator
    const adminActions = [
        "adminGetMasterData",
        "adminSaveGuru",
        "adminSaveMapel",
        "adminSaveKelas",
        "adminSavePenugasan",
        "adminGetSiswa",
        "adminSaveSiswa",
        "adminImportSiswa",
        "adminResetGuruPassword",
        "adminDeleteSiswa",
        "adminDeleteGuru",
        "adminDeleteMapel",
        "adminDeletePenugasan",
        "adminDeleteMany",
        "getAllSiswa"
    ];

    // Tambahkan session token secara otomatis
    if (adminActions.includes(currentAction)) {

        let session = null;

        try {
            const savedSession =
                sessionStorage.getItem("guru_session");

            session = savedSession
                ? JSON.parse(savedSession)
                : null;

        } catch (error) {
            throw new Error(
                "Data session tidak valid. Silakan login ulang."
            );
        }

        if (!session || !session.sessionToken) {
            throw new Error(
                "Token session admin tidak ditemukan. Silakan login ulang."
            );
        }

        if (
            String(session.role).trim().toLowerCase() !== "admin"
        ) {
            throw new Error(
                "Akses ditolak. Akun bukan Administrator."
            );
        }

        cleanPayload.sessionToken = session.sessionToken;
    }

    // Aksi yang boleh dipakai semua guru: kirim token jika ada
    if (!adminActions.includes(currentAction) && (currentAction === "getDashboardGuru" || currentAction === "changePassword" || /^guru[A-Z]/.test(currentAction))) {
        try {
            const savedGuru = JSON.parse(sessionStorage.getItem("guru_session") || "null");
            if (savedGuru && savedGuru.sessionToken) {
                cleanPayload.sessionToken = savedGuru.sessionToken;
            }
        } catch (error) {
            // sesi rusak: biarkan server menolak
        }
    }

    // Aksi siswa: kirim token sesi siswa
    if (/^siswa[A-Z]/.test(currentAction)) {
        try {
            const savedSiswa = JSON.parse(sessionStorage.getItem("pkl_student") || "null");
            if (savedSiswa && savedSiswa.sessionToken) {
                cleanPayload.sessionToken = savedSiswa.sessionToken;
            }
        } catch (error) {
            // sesi rusak: biarkan server menolak
        }
    }

    // Siapkan parameter POST
    const params = new URLSearchParams();

    params.append("action", currentAction);

    Object.keys(cleanPayload).forEach(function (key) {

        const value = cleanPayload[key];

        if (value !== undefined && value !== null) {

            params.append(
                key,
                typeof value === "object"
                    ? JSON.stringify(value)
                    : String(value)
            );
        }
    });

    try {

        const __t0 = performance.now();
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type":
                    "application/x-www-form-urlencoded;charset=UTF-8"
            },
            body: params.toString(),
            redirect: "follow"
        });

        if (!response.ok) {
            throw new Error(
                "HTTP Error: " + response.status
            );
        }

        // Baca respons server
        const responseText = await response.text();

        let result;

        try {
            result = JSON.parse(responseText);
        } catch (error) {
            console.error(
                "Respons server bukan JSON:",
                responseText
            );

            throw new Error(
                "Format respons dari server tidak valid."
            );
        }

        PKLPerf.record(currentAction, performance.now() - __t0, result);
        // Kembalikan hasil ke login.js atau pemanggil lainnya
        return result;

    } catch (error) {

        console.error(
            "apiPost error:",
            currentAction,
            error
        );

        throw error;
    }
}


/* =========================================================
   GET DATA SISWA
========================================================= */

/**
 * Mengambil data siswa berdasarkan NIS.
 *
 * @param {string} nis
 * @returns {Promise}
 */

async function getSiswa(nis) {

    if (!nis) {
        return {
            success: false,
            message: "NIS belum dimasukkan."
        };
    }

    nis = String(nis).trim();

    if (!nis) {
        return {
            success: false,
            message: "NIS belum dimasukkan."
        };
    }

    try {

        const result = await apiPost(
            "getSiswa",
            {
                nis: nis
            }
        );

        return result;

    } catch (error) {

        console.error(
            "getSiswa error:",
            error
        );

        return {
            success: false,
            message:
                error.message ||
                "Terjadi kesalahan saat mengambil data siswa."
        };
    }
}


/* =========================================================
   LOGIN SISWA (NIS) - mengembalikan data siswa + token sesi
========================================================= */
async function loginSiswa(nis) {
    nis = String(nis || "").trim();
    if (!nis) {
        return { success: false, message: "NIS belum dimasukkan." };
    }
    try {
        return await apiPost("loginSiswa", { nis: nis });
    } catch (error) {
        console.error("loginSiswa error:", error);
        return {
            success: false,
            message: error.message || "Terjadi kesalahan saat login."
        };
    }
}

/* =========================================================
   TEST API
========================================================= */

/**
 * Menguji apakah Apps Script dapat dihubungi.
 */

async function testApi() {

    try {

        const result =
            await apiGet(
                "test"
            );


        return result;

    } catch (error) {

        console.error(
            "testApi error:",
            error
        );


        return {

            success: false,

            message:
                error.message ||
                "API tidak dapat dihubungi."

        };

    }

}


/* =========================================================
   GET SEMUA SISWA
========================================================= */

/**
 * Nantinya digunakan dashboard guru.
 */

async function getAllSiswa() {
    try {
        return await apiPost(
            "getAllSiswa",
            {}
        );
    } catch (error) {
        console.error(
            "getAllSiswa error:",
            error
        );

        throw error;
    }
}


/* =========================================================
   UTILITAS
========================================================= */

/**
 * Mengecek apakah API tersedia.
 */

async function checkApiConnection() {

    try {

        const result =
            await testApi();


        return (
            result &&
            result.success === true
        );

    } catch (error) {

        console.error(error);

        return false;

    }

}

/* =========================================================
   PKLPerf - ukur waktu tiap panggilan API
   Buka halaman dengan ?debug=1 (atau jalankan localStorage.setItem("pklDebug","1"))
   lalu lihat Console. PKLPerf.report() menampilkan tabel seluruh panggilan.
   total = waktu sampai respons diterima, server = waktu eksekusi Apps Script,
   jaringan = selisihnya (perjalanan, pengalihan Google, dan start dingin).
========================================================= */
const PKLPerf = (function () {
    const log = [];
    let debug = /[?&]debug=1/.test(location.search);
    try { debug = debug || localStorage.getItem("pklDebug") === "1"; } catch (e) { /* abaikan */ }
    return {
        log: log,
        record: function (action, ms, result) {
            const row = {
                action: action,
                total: Math.round(ms),
                server: result && typeof result._ms === "number" ? result._ms : null
            };
            row.jaringan = row.server === null ? null : Math.max(0, row.total - row.server);
            log.push(row);
            if (log.length > 100) log.shift();
            if (debug) {
                console.log("[API] " + action + " " + row.total + " ms (server " + row.server + " ms, jaringan " + row.jaringan + " ms)");
            }
        },
        report: function () { console.table(log); return log; }
    };
})();