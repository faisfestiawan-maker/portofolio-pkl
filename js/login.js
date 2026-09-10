/**
 * =========================================================
 * PORTOFOLIO PKL
 * LOGIN
 * =========================================================
 *
 * Menangani:
 *
 * 1. Login siswa menggunakan NIS
 * 2. Menampilkan biodata siswa
 * 3. Menyimpan data siswa sementara
 * 4. Mengarahkan siswa ke siswa.html
 *
 */


/* =========================================================
   DATA SEMENTARA
========================================================= */

let currentStudent = null;


/* =========================================================
   DOM READY
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        initLogin();

    }
);


/* =========================================================
   INIT LOGIN
========================================================= */

function initLogin() {

    const formSiswa =
        document.getElementById(
            "formLoginSiswa"
        );


    const formGuru =
        document.getElementById(
            "formLoginGuru"
        );


    /*
     * Form siswa
     */

    if (formSiswa) {

        formSiswa.addEventListener(
            "submit",
            handleLoginSiswa
        );

    }


    /*
     * Form guru
     */

    if (formGuru) {

        formGuru.addEventListener(
            "submit",
            handleLoginGuru
        );

    }


    /*
     * Tombol lanjut siswa
     */

    const btnContinue =
        document.getElementById(
            "btnContinueSiswa"
        );


    if (btnContinue) {

        btnContinue.addEventListener(
            "click",
            continueToStudentPage
        );

    }


    /*
     * Enter pada input NIS
     */

    const nisInput =
        document.getElementById(
            "nis"
        );


    if (nisInput) {

        nisInput.addEventListener(
            "input",
            function () {

                /*
                 * Hanya angka
                 */
                this.value =
                    this.value.replace(
                        /\D/g,
                        ""
                    );

            }
        );

    }


    /*
     * Load NIS tersimpan
     */

    loadRememberedNis();

}


/* =========================================================
   LOGIN SISWA
========================================================= */

async function handleLoginSiswa(event) {

    event.preventDefault();


    const nisInput =
        document.getElementById(
            "nis"
        );


    if (!nisInput) {
        return;
    }


    const nis =
        nisInput.value.trim();


    /*
     * Validasi
     */

    if (!nis) {

        showLoginMessage(
            "Perhatian",
            "Silakan masukkan NIS terlebih dahulu.",
            "warning"
        );


        nisInput.focus();

        return;

    }


    /*
     * Tombol loading
     */

    setStudentLoginLoading(
        true
    );


    hideLoginMessage();


    try {

        /*
         * Panggil API
         */

        const result =
            await getSiswa(nis);


        console.log(
            "Response getSiswa:",
            result
        );


        /*
         * Jika gagal
         */

        if (
            !result ||
            result.success !== true
        ) {

            showLoginMessage(
                "Login gagal",
                result?.message ||
                "Data siswa tidak ditemukan.",
                "error"
            );


            return;

        }


        /*
         * Simpan data siswa
         */

        currentStudent =
            normalizeStudentData(
                result.data
            );


        /*
         * Simpan NIS jika dicentang
         */

        saveRememberedNis(
            currentStudent.nis
        );


        /*
         * Tampilkan biodata
         */

        showStudentConfirmation(
            currentStudent
        );


    } catch (error) {

        console.error(
            "Login siswa error:",
            error
        );


        showLoginMessage(
            "Terjadi kesalahan",
            error.message ||
            "Tidak dapat menghubungi server.",
            "error"
        );


    } finally {

        setStudentLoginLoading(
            false
        );

    }

}


/* =========================================================
   NORMALIZE DATA SISWA
========================================================= */

function normalizeStudentData(data) {

    data =
        data || {};


    return {

        nis:
            String(
                data.nis || ""
            ).trim(),

        nama:
            String(
                data.nama || ""
            ).trim(),

        kelas:
            String(
                data.kelas || ""
            ).trim(),

        jurusan:
            String(
                data.jurusan || ""
            ).trim(),

        tempatPKL:
            String(
                data.tempatPKL || ""
            ).trim(),

        tahun:
            String(
                data.tahun || ""
            ).trim()

    };

}


/* =========================================================
   TAMPILKAN KONFIRMASI SISWA
========================================================= */

function showStudentConfirmation(
    student
) {

    const loginCard =
        document.getElementById(
            "loginCard"
        );


    const confirmation =
        document.getElementById(
            "studentConfirmation"
        );


    if (!confirmation) {
        return;
    }


    /*
     * Isi data
     */

    setElementText(
        "studentNis",
        student.nis
    );


    setElementText(
        "studentNama",
        student.nama
    );


    setElementText(
        "studentKelas",
        student.kelas
    );


    setElementText(
        "studentJurusan",
        student.jurusan
    );


    setElementText(
        "studentTempatPKL",
        student.tempatPKL
    );


    setElementText(
        "studentTahun",
        student.tahun
    );


    /*
     * Sembunyikan login
     */

    if (loginCard) {

        loginCard.hidden =
            true;

    }


    /*
     * Tampilkan konfirmasi
     */

    confirmation.hidden =
        false;


    confirmation.classList.add(
        "show"
    );


    /*
     * Scroll ke bagian konfirmasi
     */

    setTimeout(
        function () {

            confirmation.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

        },
        100
    );

}


/* =========================================================
   LANJUT KE HALAMAN SISWA
========================================================= */

function continueToStudentPage() {

    /*
     * Pastikan data siswa tersedia
     */

    if (!currentStudent) {

        showLoginMessage(
            "Data belum tersedia",
            "Silakan login terlebih dahulu.",
            "warning"
        );

        return;

    }


    /*
     * Simpan session siswa
     */

    try {

        sessionStorage.setItem(
            "pkl_student",
            JSON.stringify(
                currentStudent
            )
        );


    } catch (error) {

        console.warn(
            "Tidak dapat menyimpan session:",
            error
        );

    }


    /*
     * Arahkan ke siswa.html
     */

    window.location.href =
        "siswa.html";

}


/* =========================================================
   LOGIN GURU / ADMIN
========================================================= */

async function handleLoginGuru(event) {

    event.preventDefault();


    /*
     * Untuk sementara login guru belum diaktifkan.
     *
     * Kita akan membuat endpoint:
     *
     * action=loginAdmin
     *
     * pada Code.gs setelah login siswa
     * sudah berhasil.
     */

    showLoginMessage(
        "Login Guru/Admin",
        "Fitur login Guru/Admin akan kita aktifkan setelah sistem autentikasi admin selesai dibuat.",
        "info"
    );

}


/* =========================================================
   LOADING SISWA
========================================================= */

function setStudentLoginLoading(
    loading
) {

    const button =
        document.getElementById(
            "btnLoginSiswa"
        );


    if (!button) {
        return;
    }


    const buttonText =
        button.querySelector(
            ".button-text"
        );


    const buttonIcon =
        button.querySelector(
            ".button-icon"
        );


    const buttonLoading =
        button.querySelector(
            ".button-loading"
        );


    button.disabled =
        loading;


    if (buttonText) {

        buttonText.hidden =
            loading;

    }


    if (buttonIcon) {

        buttonIcon.hidden =
            loading;

    }


    if (buttonLoading) {

        buttonLoading.hidden =
            !loading;

    }

}


/* =========================================================
   MESSAGE
========================================================= */

function showLoginMessage(
    title,
    message,
    type = "info"
) {

    const messageBox =
        document.getElementById(
            "loginMessage"
        );


    const messageTitle =
        document.getElementById(
            "messageTitle"
        );


    const messageContent =
        document.getElementById(
            "messageContent"
        );


    if (!messageBox) {
        return;
    }


    /*
     * Hapus class lama
     */

    messageBox.classList.remove(
        "success",
        "error",
        "warning",
        "info"
    );


    /*
     * Tambahkan class baru
     */

    messageBox.classList.add(
        type
    );


    /*
     * Isi pesan
     */

    if (messageTitle) {

        messageTitle.textContent =
            title;

    }


    if (messageContent) {

        messageContent.textContent =
            message;

    }


    /*
     * Tampilkan
     */

    messageBox.hidden =
        false;


    /*
     * Scroll
     */

    setTimeout(
        function () {

            messageBox.scrollIntoView({
                behavior: "smooth",
                block: "nearest"
            });

        },
        50
    );

}


/* =========================================================
   HIDE MESSAGE
========================================================= */

function hideLoginMessage() {

    const messageBox =
        document.getElementById(
            "loginMessage"
        );


    if (messageBox) {

        messageBox.hidden =
            true;

    }

}


/* =========================================================
   SET ELEMENT TEXT
========================================================= */

function setElementText(
    id,
    value
) {

    const element =
        document.getElementById(
            id
        );


    if (element) {

        element.textContent =
            value || "-";

    }

}


/* =========================================================
   REMEMBER NIS
========================================================= */

function saveRememberedNis(
    nis
) {

    const checkbox =
        document.getElementById(
            "rememberNis"
        );


    if (!checkbox) {
        return;
    }


    try {

        if (
            checkbox.checked &&
            nis
        ) {

            localStorage.setItem(
                "pkl_nis",
                nis
            );

        } else {

            localStorage.removeItem(
                "pkl_nis"
            );

        }

    } catch (error) {

        console.warn(
            "LocalStorage tidak tersedia.",
            error
        );

    }

}


/* =========================================================
   LOAD REMEMBERED NIS
========================================================= */

function loadRememberedNis() {

    const nisInput =
        document.getElementById(
            "nis"
        );


    const checkbox =
        document.getElementById(
            "rememberNis"
        );


    if (
        !nisInput ||
        !checkbox
    ) {

        return;

    }


    try {

        const savedNis =
            localStorage.getItem(
                "pkl_nis"
            );


        if (savedNis) {

            nisInput.value =
                savedNis;

            checkbox.checked =
                true;

        }

    } catch (error) {

        console.warn(
            "Tidak dapat membaca LocalStorage."
        );

    }

}


/* =========================================================
   GLOBAL ACCESS
========================================================= */

/*
 * Kita simpan beberapa fungsi pada window
 * agar bisa dipanggil dari file lain jika diperlukan.
 */

window.PKLLogin = {

    getCurrentStudent:
        function () {

            return currentStudent;

        },

    logout:
        function () {

            currentStudent =
                null;


            try {

                sessionStorage.removeItem(
                    "pkl_student"
                );

            } catch (error) {

                console.warn(error);

            }


            window.location.href =
                "index.html";

        }

};