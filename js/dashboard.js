document.addEventListener("DOMContentLoaded", async function () {
    const session = getGuruSession();

    if (!session) {
        window.location.href = "index.html";
        return;
    }

    const profileInfo = document.getElementById("profileInfo");
    const jumlahSiswa = document.getElementById("jumlahSiswa");
    const jumlahSudah = document.getElementById("jumlahSudah");
    const jumlahBelum = document.getElementById("jumlahBelum");
    const jumlahBimbingan = document.getElementById("jumlahBimbingan");
    const dashboardInfo = document.getElementById("dashboardInfo");
    const tableBody = document.getElementById("siswaTableBody");
    const tableTitle = document.getElementById("tableTitle");
    const tableSubtitle = document.getElementById("tableSubtitle");
    const btnLogout = document.getElementById("btnLogout");
    const searchInput = document.getElementById("searchSiswa");
    const filterStatus = document.getElementById("filterStatus");
    const siswaSectionTable = document.getElementById("siswaSectionTable");
    const portfolioStatusList = document.getElementById("portfolioStatusList");
    const progressList = document.getElementById("progressList");
    const overviewProgressSummary = document.getElementById("overviewProgressSummary");

    function normalizeRole(value) {
        return String(value || "").trim().toLowerCase();
    }

    function normalizeStudentRecord(student) {
    if (!student || typeof student !== "object") {
        return {};
    }

    const normalized = {};

    Object.keys(student).forEach((key) => {
        const cleanKey = String(key)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");

        normalized[cleanKey] = student[key];
    });

    function firstNonEmpty(...values) {
        for (const value of values) {
            if (
                value !== undefined &&
                value !== null &&
                String(value).trim() !== ""
            ) {
                return value;
            }
        }

        return "";
    }

    const pdfValue = firstNonEmpty(
        student.pdf,
        student.PDF,
        normalized.pdf,
        student.pdfurl,
        student.PDFURL,
        normalized.pdfurl,
        student.pdfUrl,
        normalized.pdfurl
    );

    const portofolioValue = firstNonEmpty(
        student.portofolio,
        student.Portofolio,
        normalized.portofolio,
        student.portfolio,
        student.Portfolio,
        pdfValue,
        student.link,
        student.Link,
        normalized.link,
        student.url,
        student.URL,
        normalized.url
    );

    const statusPdfValue = firstNonEmpty(
        student.statusPdf,
        student.statusPDF,
        normalized.statuspdf,
        student.statuspdf
    );

    const statusPortofolioValue = firstNonEmpty(
        student.statusPortofolio,
        student.portofolioStatus,
        normalized.statusportofolio
    );

    return {
        ...student,
        ...normalized,

        nis: firstNonEmpty(
            student.nis,
            student.NIS,
            normalized.nis
        ),

        nama: firstNonEmpty(
            student.nama,
            student.Nama,
            normalized.nama,
            student.name
        ),

        kelas: firstNonEmpty(
            student.kelas,
            student.Kelas,
            normalized.kelas
        ),

        jurusan: firstNonEmpty(
            student.jurusan,
            student.Jurusan,
            normalized.jurusan,
            student.jurusanNama,
            student.jurusan_nama
        ),

        tempatpkl: firstNonEmpty(
            student.tempatpkl,
            student.tempatPKL,
            normalized.tempatpkl,
            student.tempat,
            student.Tempat
        ),

        guru: firstNonEmpty(
            student.guru,
            student.Guru,
            normalized.guru
        ),

        gurupembimbing: firstNonEmpty(
            student.guruPembimbing,
            student.GuruPembimbing,
            normalized.gurupembimbing,
            student.pembimbing,
            student.Pembimbing,
            student.guru_pembimbing
        ),

        // Data PDF
        pdf: pdfValue,
        portofolio: portofolioValue,

        // Data status
        statuspdf: statusPdfValue,
        statusportofolio: statusPortofolioValue
    };
}

    function normalizeStudentList(payload) {
        if (Array.isArray(payload)) {
            return payload.map(normalizeStudentRecord);
        }

        if (Array.isArray(payload?.siswa)) {
            return payload.siswa.map(normalizeStudentRecord);
        }

        if (Array.isArray(payload?.data)) {
            return payload.data.map(normalizeStudentRecord);
        }

        if (Array.isArray(payload?.rows)) {
            return payload.rows.map(normalizeStudentRecord);
        }

        if (payload && typeof payload === "object") {
            const candidates = Object.values(payload).filter(Array.isArray);
            for (const candidate of candidates) {
                if (candidate.length > 0 && typeof candidate[0] === "object") {
                    return candidate.map(normalizeStudentRecord);
                }
            }
        }

        return [];
    }

    function detectRole(currentSession) {
        const candidates = [
            currentSession?.role,
            currentSession?.roles,
            currentSession?.jenis,
            currentSession?.level,
            currentSession?.userRole,
            currentSession?.permission
        ];

        for (const candidate of candidates) {
            const value = normalizeRole(candidate);
            if (!value) continue;
            if (value.includes("admin")) return "admin";
            if (value.includes("guru")) return "guru";
        }

        return "guru";
    }

    const userRole = detectRole(session);
    const isAdmin = userRole === "admin";

    console.log("SESSION LOGIN:", session);
    console.log("ROLE TERDETEKSI:", userRole);
    console.log("IS ADMIN:", isAdmin);

    if (profileInfo) {
        const nama = session.nama || "Guru";
        const email = session.email || "-";
        const roleText = isAdmin ? "Admin" : "Guru";
        profileInfo.textContent = `${nama} · ${email} · ${roleText}`;
    }

    if (btnLogout) {
        btnLogout.addEventListener("click", function () {
            clearGuruSession();
            window.location.href = "index.html";
        });
    }

    document.querySelectorAll(".menu-item").forEach((button) => {
        button.addEventListener("click", function () {
            const target = this.dataset.target;
            document.querySelectorAll(".menu-item").forEach((item) => item.classList.toggle("active", item === this));
            document.querySelectorAll(".dashboard-view").forEach((section) => {
                section.classList.toggle("hidden", section.id !== target);
            });
        });
    });

    let allSiswa = [];
    let bimbinganSiswa = [];
    let submittedNis = new Set();

    function getSubmittedNisSet(payload) {
    /*
     * Hanya mengambil data portofolio.
     * Jangan mengambil payload.data atau payload.siswa
     * karena data tersebut bisa berisi seluruh siswa,
     * termasuk siswa yang belum submit.
     */

    const candidateLists = [
        payload?.portofolio,
        payload?.portfolio,
        payload?.submitted,
        payload?.submittedData
    ];

    const set = new Set();

    function getPdfValue(item) {
        return (
            item?.pdf ||
            item?.PDF ||
            item?.pdfurl ||
            item?.PDFURL ||
            item?.pdfUrl ||
            item?.link ||
            item?.Link ||
            item?.url ||
            item?.URL ||
            item?.portofolio ||
            item?.portfolio ||
            ""
        );
    }

    function hasValidPdfLink(value) {
        if (value === undefined || value === null) {
            return false;
        }

        const text = String(value).trim();

        if (!text || text === "-") {
            return false;
        }

        return (
            text.includes("drive.google.com") ||
            text.includes("docs.google.com") ||
            text.includes("googleapis.com")
        );
    }

    candidateLists.forEach((candidate) => {
        const list = Array.isArray(candidate) ? candidate : [];

        list.forEach((item) => {
            if (!item || typeof item !== "object") {
                return;
            }

            const nis =
                item?.nis ||
                item?.NIS ||
                item?.nisSiswa ||
                item?.studentNis ||
                item?.idSiswa;

            const pdfValue = getPdfValue(item);

            /*
             * NIS hanya dimasukkan jika benar-benar
             * mempunyai link PDF.
             */
            if (nis && hasValidPdfLink(pdfValue)) {
                set.add(String(nis).trim());
            }
        });
    });

    return set;
    }

    function isLikelyPortfolioUrl(value) {
        if (value === undefined || value === null || value === "") {
            return false;
        }

        if (typeof value !== "string") {
            value = String(value);
        }

        const trimmed = value.trim();
        if (!trimmed || trimmed === "-" || trimmed.toLowerCase() === "null") {
            return false;
        }

        return /^https?:\/\//i.test(trimmed) || /drive\.google\.com|docs\.google\.com|googleapis\.com/i.test(trimmed);
    }

    function getPortfolioLinkValue(siswa) {
    if (!siswa || typeof siswa !== "object") {
        return "";
    }

    const candidates = [
        siswa.pdf,
        siswa.PDF,
        siswa.pdfurl,
        siswa.PDFURL,
        siswa.pdfUrl,
        siswa.link,
        siswa.Link,
        siswa.url,
        siswa.URL,
        siswa.portofolio,
        siswa.portfolio,
        siswa.Portofolio
    ];

    for (const candidate of candidates) {
        if (candidate === undefined || candidate === null) {
            continue;
        }

        if (typeof candidate === "object") {
            const objectValue =
                candidate.url ||
                candidate.link ||
                candidate.pdf ||
                candidate.download ||
                "";

            if (String(objectValue).trim()) {
                return String(objectValue).trim();
            }

            continue;
        }

        const text = String(candidate).trim();

        // Lewati nilai kosong
        if (!text || text === "-") {
            continue;
        }

        // Jika berisi URL langsung
        const match = text.match(/https?:\/\/[^\s]+/i);

        if (match && match[0]) {
            return match[0].replace(/[),.;]+$/, "");
        }
    }

    return "";
    }

    function isSubmittedValue(value) {
    if (value === undefined || value === null) {
        return false;
    }

    if (typeof value === "boolean") {
        return value;
    }

    if (typeof value === "number") {
        return value > 0;
    }

    if (typeof value === "object") {
        return false;
    }

    const normalized = String(value)
        .trim()
        .toLowerCase();

    if (!normalized || normalized === "-") {
        return false;
    }

    /*
     * Status yang secara eksplisit menunjukkan
     * portofolio sudah tersimpan.
     */
    const submittedStatuses = [
        "pdf tersimpan",
        "sudah submit",
        "submitted",
        "terkirim",
        "terupload",
        "uploaded"
    ];

    if (submittedStatuses.includes(normalized)) {
        return true;
    }

    /*
     * Status yang menunjukkan belum submit.
     */
    const pendingStatuses = [
        "belum",
        "pending",
        "not submitted",
        "not yet",
        "0",
        "tidak",
        "no",
        "waiting",
        "belum submit",
        "belum mengirim",
        "belum tersimpan"
    ];

    if (pendingStatuses.includes(normalized)) {
        return false;
    }

    /*
     * Jangan menggunakan includes("submit")
     * karena dapat menghasilkan pembacaan status
     * yang tidak diinginkan.
     */
    return false;
    }

        function getStatusFromSiswa(siswa) {
        const pdf = String(
            siswa?.pdf ??
            siswa?.PDF ??
            siswa?.portofolio ??
            siswa?.portfolio ??
            ""
        ).trim();

        const status = String(
            siswa?.statusPdf ??
            siswa?.statusPDF ??
            siswa?.statusPortofolio ??
            siswa?.statusportofolio ??
            siswa?.status ??
            ""
        ).trim().toLowerCase();

        const pdfValid =
            pdf.startsWith("http://") ||
            pdf.startsWith("https://");

        const statusValid = [
            "pdf tersimpan",
            "sudah submit",
            "submitted",
            "terkirim",
            "terupload",
            "uploaded"
        ].includes(status);

        if (pdfValid || statusValid) {
            return {
            label: "Sudah Submit",
            className: "success",
            submitted: true
            };
        }

        return {
            label: "Belum Submit",
            className: "warning",
            submitted: false
        };
        }

    function getPortofolioCellHtml(siswa) {
        const value = getPortfolioLinkValue(siswa);

        if (!value || !isLikelyPortfolioUrl(value)) {
            return "-";
        }

        const safeUrl = String(value).trim();
        return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="portfolio-download-link">Download</a>`;
    }

    function getStatusBadgeHtml(siswa) {
        const status = getStatusFromSiswa(siswa);
        return `<span class="status-badge ${status.className}">${status.label}</span>`;
    }

    function isCurrentAdminGuidedStudent(siswa) {
        if (!isAdmin) {
            return false;
        }

        const std = normalizeStudentRecord(siswa);
        const currentName = normalizeRole(session?.nama);
        const currentEmail = normalizeRole(session?.email);

        const guideCandidates = [
            std.gurupembimbing,
            std.guruPembimbing,
            std.guru,
            std.pembimbing,
            std.guruPembimbingNama,
            std.guruPj,
            std.guru_pembimbing,
            std.gurupengampu,
            std.guruPengampu,
            std.waliKelas
        ];

        return guideCandidates.some((value) => {
            if (value === undefined || value === null) {
                return false;
            }

            const candidate = normalizeRole(value);
            if (!candidate) {
                return false;
            }

            const matchName = Boolean(
                currentName &&
                (
                    candidate === currentName ||
                    candidate.includes(currentName) ||
                    currentName.includes(candidate)
                )
            );

            const matchEmail = Boolean(
                currentEmail &&
                (
                    candidate === currentEmail ||
                    candidate.includes(currentEmail)
                )
            );

            return matchName || matchEmail;
        });
    }

    function renderSiswaTable(list, targetElement) {
        const source = targetElement || tableBody;

        if (!source) return;

        if (!list || list.length === 0) {
            source.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-row">
                        <div class="empty-state">
                            <div class="empty-icon"><i class="fa-solid fa-user-slash"></i></div>
                            <h3>Belum ada siswa</h3>
                            <p>Data siswa akan muncul di sini setelah tersedia.</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        source.innerHTML = list.map((siswa, index) => {
            const std = normalizeStudentRecord(siswa);
            const statusHtml = getStatusBadgeHtml(std);
            const nama = escapeHtml(std.nama || std.Nama || "-");
            const nis = escapeHtml(std.nis || std.NIS || "-");
            const kelas = escapeHtml(std.kelas || std.Kelas || "-");
            const jurusan = escapeHtml(std.jurusan || std.Jurusan || std.jurusanNama || std.jurusan_nama || "-");
            const tempat = escapeHtml(std.tempatpkl || std.tempatPKL || std.tempat || std.Tempat || "-");
            const portofolio = getPortofolioCellHtml(std);
            const isGuidedRow = isCurrentAdminGuidedStudent(std);

            return `
                <tr class="${isGuidedRow ? "guided-row" : ""}">
                    <td>${index + 1}</td>
                    <td>${nis}</td>
                    <td>
                        <div class="student-cell">
                            <div class="student-avatar">${(nama || "S").charAt(0).toUpperCase()}</div>
                            <div class="student-name">
                                <strong>${nama}</strong>
                            </div>
                        </div>
                    </td>
                    <td>${kelas}</td>
                    <td>${jurusan}</td>
                    <td>${tempat}</td>
                    <td>${statusHtml}</td>
                    <td>${portofolio}</td>
                </tr>
            `;
        }).join("");
    }

    function renderSiswa(list) {
        if (!tableBody) return;

        const visibleList = Array.isArray(list) ? list : [];
        renderSiswaTable(visibleList, tableBody);
        if (siswaSectionTable) {
            const tableHtml = `
                <div class="table-wrapper">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>NIS</th>
                                <th>Nama</th>
                                <th>Kelas</th>
                                <th>Jurusan</th>
                                <th>Tempat PKL</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${visibleList.map((siswa, index) => {
                                const std = normalizeStudentRecord(siswa);
                                const status = getStatusFromSiswa(std).label;
                                const portofolio = getPortofolioCellHtml(std);
                                const isGuidedRow = isCurrentAdminGuidedStudent(std);
                                return `
                                    <tr class="${isGuidedRow ? "guided-row" : ""}">
                                        <td>${index + 1}</td>
                                        <td>${escapeHtml(std.nis || std.NIS || "-")}</td>
                                        <td>${escapeHtml(std.nama || std.Nama || "-")}</td>
                                        <td>${escapeHtml(std.kelas || std.Kelas || "-")}</td>
                                        <td>${escapeHtml(std.jurusan || std.Jurusan || "-")}</td>
                                        <td>${escapeHtml(std.tempatpkl || std.tempatPKL || std.tempat || "-")}</td>
                                        <td><span class="status-badge ${getStatusFromSiswa(std).className}">${status}</span></td>
                                        <td>${portofolio}</td>
                                    </tr>
                                `;
                            }).join("") || `
                                <tr><td colspan="7"><div class="empty-state"><div class="empty-icon"><i class="fa-solid fa-user-slash"></i></div><h3>Belum ada data</h3></div></td></tr>
                            `}
                        </tbody>
                    </table>
                </div>
            `;
            siswaSectionTable.innerHTML = tableHtml;
        }
    }

    function applyFilter() {

    const query =
        (searchInput?.value || "")
            .trim()
            .toLowerCase();

    const statusValue =
        filterStatus?.value || "all";


    /*
     * Admin mencari seluruh siswa.
     * Guru hanya mencari siswa bimbingannya.
     */

    const sourceList =
        isAdmin
            ? allSiswa
            : bimbinganSiswa;


    const filtered =
        sourceList.filter((siswa) => {

            const std =
                normalizeStudentRecord(
                    siswa
                );


            const nameMatch =
                `${std.nama || std.Nama || ""} ${std.nis || std.NIS || ""} ${std.kelas || std.Kelas || ""}`
                    .toLowerCase()
                    .includes(query);


            const status =
                getStatusFromSiswa(
                    std
                ).label.toLowerCase();


            const statusMatch =
                statusValue === "all" ||
                (
                    statusValue === "submitted" &&
                    status.includes("sudah")
                ) ||
                (
                    statusValue === "pending" &&
                    status.includes("belum")
                );


            return (
                nameMatch &&
                statusMatch
            );

        });


    renderSiswa(
        filtered
    );


    if (dashboardInfo) {

        const label =
            isAdmin
                ? "Monitoring Portofolio PKL seluruh siswa"
                : `Monitoring Portofolio PKL siswa bimbingan ${session.nama || "Guru"}`;


        dashboardInfo.textContent =
            `${label} (${filtered.length} siswa)`;

    }

}

    function countStatus(list) {
        const total = Array.isArray(list) ? list.length : 0;
        let sudah = 0;
        let belum = 0;

        list.forEach((siswa) => {
            const status = getStatusFromSiswa(siswa).label;
            if (status === "Sudah Submit") {
                sudah += 1;
            } else {
                belum += 1;
            }
        });

        return { total, sudah, belum };
    }

    function renderPortfolioCards(list, targetElement = portfolioStatusList) {
        if (!targetElement) return;

        const cards = [
            { label: "Sudah Submit", count: countStatus(list).sudah, className: "success", icon: "fa-circle-check" },
            { label: "Belum Submit", count: countStatus(list).belum, className: "warning", icon: "fa-clock" },
            { label: "Total Siswa", count: list.length, className: "primary", icon: "fa-user-graduate" }
        ];

        targetElement.innerHTML = cards.map((card) => `
            <div class="portfolio-status-card ${card.className}">
                <div class="portfolio-status-icon"><i class="fa-solid ${card.icon}"></i></div>
                <div>
                    <span>${card.label}</span>
                    <strong>${card.count}</strong>
                </div>
            </div>
        `).join("");
    }

    function renderProgressList(list, targetElement = progressList) {
        if (!targetElement) return;
        const total = list.length || 1;
        const sudah = countStatus(list).sudah;
        const percent = Math.round((sudah / total) * 100);

        targetElement.innerHTML = `
            <div class="progress-summary">
                <div class="progress-header">
                    <span>Persentase portofolio terkirim</span>
                    <strong>${percent}%</strong>
                </div>
                <div class="progress-bar">
                    <span style="width:${percent}%"></span>
                </div>
                <small>${sudah} dari ${total} siswa sudah submit</small>
            </div>
        `;
    }

    async function loadAllSiswaForAdmin() {
        try {
            console.log("ADMIN: mengambil seluruh data siswa...");

            const result = await getAllSiswa();

            console.log("ADMIN: response getAllSiswa:", result);

            if (!result) {
                throw new Error("Response getAllSiswa kosong.");
            }

            if (result.success !== true) {
                throw new Error(
                    result.message || "getAllSiswa gagal."
                );
            }

            const siswa = normalizeStudentList(
                result.data || []
            );

            console.log(
                "ADMIN: jumlah siswa dari getAllSiswa:",
                siswa.length
            );

            return siswa;

        } catch (error) {

            console.error(
                "ADMIN getAllSiswa error:",
                error
            );

            throw error;
        }
    }

    try {
        const result = await apiPost("getDashboardGuru", { email: session.email });

        if (!result || result.success !== true) {
            throw new Error(result?.message || "Data dashboard gagal dimuat.");
        }

        const data = result.data || {};

        const rawSiswa = normalizeStudentList(data);

        const fetchedAllSiswa = isAdmin
            ? await loadAllSiswaForAdmin()
            : rawSiswa;

        if (isAdmin) {
            allSiswa = fetchedAllSiswa;

            console.log(
                "ADMIN: data seluruh siswa:",
                allSiswa
            );

        } else {
            allSiswa = rawSiswa;

            console.log(
                "GURU: data siswa bimbingan:",
                allSiswa
            );
        }

            submittedNis = new Set(
                allSiswa
                    .filter(function (siswa) {
                        return getStatusFromSiswa(siswa).submitted;
                    })
                    .map(function (siswa) {
                        return String(
                            siswa.nis ||
                            siswa.NIS ||
                            ""
                        ).trim();
                    })
                    .filter(Boolean)
            );

            console.log(
                "NIS yang terdeteksi sudah submit:",
                Array.from(submittedNis)
            );

            console.log(
                "Jumlah NIS sudah submit:",
                submittedNis.size
            );

        /* =========================================================
        FILTER SISWA BIMBINGAN
        ========================================================= */

        const currentName =
            normalizeRole(
                session.nama
            );

        const currentEmail =
            normalizeRole(
                session.email
            );


        function isStudentBimbingan(siswa) {

            /*
            * Normalisasi data siswa terlebih dahulu.
            *
            * Kolom "Guru Pembimbing" dari Spreadsheet
            * akan tersedia sebagai:
            *
            * std.gurupembimbing
            */

            const std =
                normalizeStudentRecord(
                    siswa
                );


            const guruCandidates = [

                // Properti hasil normalisasi Spreadsheet
                std.gurupembimbing,

                // Alternatif nama properti
                std.guruPembimbing,

                std.guru,

                std.pembimbing,

                std.guruPembimbingNama,

                std.guruPj,

                std.guru_pembimbing

            ];


            return guruCandidates.some(
                function (value) {

                    // Data kosong tidak dianggap cocok
                    if (
                        value === undefined ||
                        value === null ||
                        String(value).trim() === ""
                    ) {

                        return false;

                    }


                    const candidate =
                        normalizeRole(
                            value
                        );


                    if (!candidate) {

                        return false;

                    }


                    /*
                    * Pencocokan berdasarkan nama guru
                    */

                    const matchName =
                        Boolean(
                            currentName &&
                            (
                                candidate === currentName ||
                                candidate.includes(
                                    currentName
                                ) ||
                                currentName.includes(
                                    candidate
                                )
                            )
                        );


                    /*
                    * Pencocokan berdasarkan email guru
                    */

                    const matchEmail =
                        Boolean(
                            currentEmail &&
                            (
                                candidate === currentEmail ||
                                candidate.includes(
                                    currentEmail
                                )
                            )
                        );


                    return (
                        matchName ||
                        matchEmail
                    );

                }
            );

        }


        /*
        * Ambil siswa yang sesuai dengan guru
        * pembimbing yang sedang login.
        */

        bimbinganSiswa =
            allSiswa.filter(
                isStudentBimbingan
            );

        console.table(
        rawSiswa.map(siswa => ({
            NIS: siswa.nis,
            Nama: siswa.nama,
            PDF: siswa.pdf,
            Portofolio: siswa.portofolio,
            StatusPDF: siswa.statusPdf,
            StatusPortofolio: siswa.statusPortofolio
        }))
        );


        /*
        * Debugging untuk memeriksa hasil filter
        */

        console.log(
            "Nama guru login:",
            session.nama
        );

        console.log(
            "Email guru login:",
            session.email
        );

        console.log(
            "Data seluruh siswa:",
            allSiswa
        );

        console.log(
            "Data siswa bimbingan:",
            bimbinganSiswa
        );

        console.log(
            "Jumlah siswa bimbingan:",
            bimbinganSiswa.length
        );

        /* =========================================================
        HITUNG STATISTIK DASHBOARD
        ========================================================= */

        const statisticList =
            isAdmin
                ? allSiswa
                : bimbinganSiswa;


        const statusCount =
            countStatus(
                statisticList
            );


        const totalSiswa =
            isAdmin
                ? allSiswa.length
                : bimbinganSiswa.length;


        const totalSudah =
            statusCount.sudah;


        const totalBelum =
            statusCount.belum;


        const totalBimbingan =
            bimbinganSiswa.length;

        if (jumlahSiswa) {
            jumlahSiswa.textContent =
                String(totalSiswa);
        }

        if (jumlahSudah) {
            jumlahSudah.textContent =
                String(totalSudah);
        }

        if (jumlahBelum) {
            jumlahBelum.textContent =
                String(totalBelum);
        }

        if (jumlahBimbingan) {
            jumlahBimbingan.textContent =
                String(totalBimbingan);
        }

        if (tableTitle) tableTitle.textContent = isAdmin ? "Daftar Semua Siswa" : "Daftar Siswa Bimbingan";
        if (tableSubtitle) tableSubtitle.textContent = isAdmin ? "Monitoring seluruh siswa dan status portofolio" : "Monitoring status pengiriman portofolio siswa";
        if (dashboardInfo) dashboardInfo.textContent = isAdmin ? "Monitoring Portofolio PKL seluruh siswa" : `Monitoring Portofolio PKL siswa bimbingan ${session.nama || "Guru"}`;

        const visibleList = isAdmin ? allSiswa : bimbinganSiswa;
        renderSiswa(visibleList);
        renderProgressList(visibleList, overviewProgressSummary || progressList);

        if (overviewProgressSummary && progressList) {
            renderProgressList(visibleList, progressList);
        }

        if (searchInput) {
            searchInput.addEventListener("input", applyFilter);
        }

        if (filterStatus) {
            filterStatus.addEventListener("change", applyFilter);
        }
    } catch (error) {
        console.error("Dashboard guru error:", error);

        if (dashboardInfo) {
            dashboardInfo.textContent = error.message || "Data dashboard gagal dimuat.";
        }

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-row">
                        <div class="empty-state">
                            <div class="empty-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
                            <h3>Data tidak tersedia</h3>
                            <p>${escapeHtml(error.message || "Tidak dapat memuat data siswa.")}</p>
                        </div>
                    </td>
                </tr>
            `;
        }
    }

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});