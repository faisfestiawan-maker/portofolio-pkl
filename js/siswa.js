document.addEventListener("DOMContentLoaded", function () {
    initStudentPage();
});

function initStudentPage() {
    const student = getCurrentStudent();

    if (!student) {
        window.location.href = "index.html";
        return;
    }

    populateStudentProfile(student);
    renderPortfolioInputs();
    restoreStoredPortfolioPdf(student);
    bindStudentEvents();
}

function getCurrentStudent() {
    try {
        const raw = sessionStorage.getItem("pkl_student");
        return raw ? JSON.parse(raw) : null;
    } catch (error) {
        console.error("Gagal membaca data siswa:", error);
        return null;
    }
}

function populateStudentProfile(student) {
    const fields = {
        studentNama: student.nama || "-",
        studentNis: student.nis || "-",
        studentKelas: student.kelas || "-",
        studentTempat: student.tempatPKL || "-",
        nama: student.nama || "",
        nis: student.nis || "",
        kelas: student.kelas || "",
        tempatPKL: student.tempatPKL || ""
    };

    Object.entries(fields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
            element.value = value;
        }
    });
}

function getPdfStudentData() {
    const student = getCurrentStudent();
    if (!student) return null;

    return {
        nama: student.nama || "-",
        nis: student.nis || "-",
        kelas: student.kelas || "-",
        jurusan: student.jurusan || "-",
        tempatPKL: student.tempatPKL || "-",
        tahun: student.tahun || "-"
    };
}

function renderPortfolioInputs() {
    const container = document.getElementById("photoInputs");
    if (!container) return;

    container.innerHTML = "";

    for (let i = 1; i <= 8; i++) {
        const item = document.createElement("div");
        item.className = "portfolio-item";
        item.innerHTML = `
            <div class="portfolio-header">
                <span>Foto ${i}</span>
            </div>
            <input type="file" accept="image/*" data-index="${i}" required>
            <textarea rows="3" data-index-desc="${i}" placeholder="Deskripsi kegiatan ${i}..." required></textarea>
        `;
        container.appendChild(item);
    }
}

function bindStudentEvents() {
    const btnLogout = document.getElementById("btnLogout");
    if (btnLogout) {
        btnLogout.addEventListener("click", function () {
            sessionStorage.removeItem("pkl_student");
            sessionStorage.removeItem(getPortfolioPdfKey(getCurrentStudent()));
            window.location.href = "index.html";
        });
    }

    const form = document.getElementById("portfolioForm");
    if (form) {
        form.addEventListener("submit", handlePortfolioSubmit);
    }

const previewButton = document.getElementById("btnPreviewPdf");

    if (previewButton) {
        previewButton.addEventListener("click", async function (event) {
            event.preventDefault();

            const originalText = previewButton.textContent;

            try {
                previewButton.disabled = true;
                previewButton.textContent = "Membuat PDF...";

                const pdfBlob = await generatePdfPreview();

                if (!pdfBlob) {
                    throw new Error("PDF gagal dibuat.");
                }

                const pdfUrl = URL.createObjectURL(pdfBlob);

                // Membuka PDF pada tab browser baru
                const newTab = window.open(pdfUrl, "_blank");

                if (!newTab) {
                    URL.revokeObjectURL(pdfUrl);

                    throw new Error(
                        "Preview diblokir browser. Silakan izinkan pop-up untuk situs ini."
                    );
                }

                /*
                * Browser akan menampilkan PDF Viewer.
                * Siswa dapat mengunduh PDF melalui tombol Download
                * pada PDF Viewer browser.
                */

                setTimeout(function () {
                    URL.revokeObjectURL(pdfUrl);
                }, 60000);

            } catch (error) {
                console.error("Gagal preview PDF:", error);

                alert(
                    error.message ||
                    "PDF gagal ditampilkan."
                );

            } finally {
                previewButton.disabled = false;
                previewButton.textContent = originalText;
            }
        });
    }
}


function getPortfolioPdfKey(student) {
    return `pkl_portfolio_pdf_${(student?.nis || "unknown").trim()}`;
}

function saveStoredPortfolioPdf(pdfBlob, student) {
    if (!pdfBlob || !student) return;

    const reader = new FileReader();
    const key = getPortfolioPdfKey(student);

    reader.onloadend = function () {
        try {
            sessionStorage.setItem(key, String(reader.result || ""));
            showStoredPortfolioPdf(reader.result, student);
        } catch (error) {
            console.error("Gagal menyimpan PDF di browser:", error);
        }
    };

    reader.onerror = function () {
        console.error("Gagal mengubah PDF menjadi data URL.");
    };

    reader.readAsDataURL(pdfBlob);
}

function restoreStoredPortfolioPdf(student) {
    if (!student) return;

    const key = getPortfolioPdfKey(student);
    const pdfData = sessionStorage.getItem(key);

    if (pdfData) {
        showStoredPortfolioPdf(pdfData, student);
    }
}

function dataUrlToBlob(dataUrl) {
    if (!dataUrl || typeof dataUrl !== "string") return null;

    const parts = dataUrl.split(",");
    const meta = parts[0] || "";
    const data = parts[1] || "";

    if (!data) return null;

    const mimeMatch = meta.match(/data:(.*?);base64/i);
    const mime = mimeMatch && mimeMatch[1] ? mimeMatch[1] : "application/pdf";

    const binaryString = atob(data);
    const bytes = new Uint8Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }

    return new Blob([bytes], { type: mime });
}

function showStoredPortfolioPdf(pdfData, student) {
    const panel = document.getElementById("portfolioDownloadPanel");
    const previewLink = document.getElementById("portfolioPdfPreview");
    const downloadLink = document.getElementById("portfolioPdfDownload");

    if (!panel || !previewLink || !downloadLink || !pdfData) {
        return;
    }

    const fileName = `${(student?.nis || "portofolio")}_portofolio.pdf`;

    let previewUrl = null;
    const blob = dataUrlToBlob(pdfData);

    if (blob) {
        previewUrl = URL.createObjectURL(blob);
    }

    previewLink.href = previewUrl || pdfData;
    previewLink.target = "_blank";
    previewLink.rel = "noopener noreferrer";
    previewLink.removeAttribute("download");
    previewLink.setAttribute("title", "Lihat PDF portfolio");

    if (previewUrl) {
        previewLink.onclick = function () {
            setTimeout(function () {
                URL.revokeObjectURL(previewUrl);
            }, 30000);
        };
    } else {
        previewLink.onclick = null;
    }

    downloadLink.href = pdfData;
    downloadLink.setAttribute("download", fileName);
    downloadLink.setAttribute("title", "Download PDF portfolio");
    downloadLink.onclick = function () {
        if (!pdfData) return;
        downloadLink.href = pdfData;
    };

    panel.hidden = false;
}

async function uploadPdfToDrive(pdfBlob, dataSiswa) {

    const pdfBase64 =
        await blobToBase64(pdfBlob);

    const payload = {

        nis: dataSiswa.nis,

        nama: dataSiswa.nama,

        pdfName:
            dataSiswa.nis + "_portofolio.pdf",

        pdfData:
            pdfBase64

    };

    console.log(
        "Upload PDF dengan data siswa:",
        dataSiswa
    );

    const result =
        await apiPost(
            "submitPdf",
            payload
        );

    if (
        !result ||
        !result.success
    ) {

        throw new Error(
            result?.message ||
            "Upload PDF gagal."
        );

    }

    return result;

}

function blobToBase64(blob) {

  return new Promise(
    function(resolve, reject) {

      const reader =
        new FileReader();


      reader.onloadend =
        function() {

          resolve(
            reader.result
          );

        };


      reader.onerror =
        function(error) {

          reject(
            error
          );

        };


      reader.readAsDataURL(
        blob
      );

    }
  );

}

async function handlePortfolioSubmit(event) {

    event.preventDefault();

    const student = getCurrentStudent();

    if (!student) {

        alert("Sesi siswa tidak tersedia. Silakan login kembali.");

        window.location.href = "index.html";

        return;
    }


    const photoInputs =
        document.querySelectorAll(
            "#photoInputs input[type='file']"
        );

    const textAreas =
        document.querySelectorAll(
            "#photoInputs textarea"
        );


    if (
        photoInputs.length !== 8 ||
        textAreas.length !== 8
    ) {

        alert("Form foto belum lengkap.");

        return;
    }


    /*
     * ================================================
     * CEK SEMUA FOTO DAN DESKRIPSI
     * ================================================
     */

    for (let i = 0; i < 8; i++) {

        const file =
            photoInputs[i].files[0];

        const description =
            textAreas[i].value.trim();


        if (!file) {

            alert(
                `Foto ${i + 1} belum dipilih.`
            );

            return;
        }


        if (!description) {

            alert(
                `Deskripsi foto ${i + 1} belum diisi.`
            );

            return;
        }

    }


    /*
     * ================================================
     * TAMPILKAN PROSES
     * ================================================
     */

    const submitButton =
        event.submitter ||
        document.querySelector(
            "#portfolioForm button[type='submit']"
        );


    const originalButtonText =
        submitButton
            ? submitButton.textContent
            : "";


    if (submitButton) {

        submitButton.disabled = true;

        submitButton.textContent =
            "Mengupload foto...";
    }


    try {

        /*
         * ============================================
         * BUAT PAYLOAD
         * ============================================
         */

        const payload = {

            action: "submitPortofolio",

            nis:
                student.nis || "",

            nama:
                student.nama || "",

            kelas:
                student.kelas || "",

            tempatPKL:
                student.tempatPKL || "",

            tahun:
                student.tahun || "",

            tempatTanggalLahir:
                getInputValue("tempatLahir") +
                ", " +
                formatDateIndonesia(
                    getInputValue("tanggalLahir")
                ),

            jenisKelamin:
                getInputValue("jenisKelamin"),

            agama:
                getInputValue("agama"),

            statusPerkawinan:
                getInputValue("statusPerkawinan"),

            alamat:
                getInputValue("alamat"),

            kota:
                getInputValue("kota"),

            noHp:
                getInputValue("noHp"),

            email:
                getInputValue("email"),

            hobi:
                getInputValue("hobi"),

            tentangSaya:
                getInputValue("tentangSaya"),

            riwayatPendidikan:
                getInputValue("riwayatPendidikan"),

            pengalamanOrganisasi:
                getInputValue("pengalamanOrganisasi"),

            pengalamanKerja:
                getInputValue("pengalamanKerja"),

            keahlian:
                getInputValue("keahlian"),

            foto: []

        };


        /*
         * ============================================
         * KONVERSI 8 FOTO KE BASE64
         * ============================================
         */

        for (let i = 0; i < 8; i++) {

            if (submitButton) {

                submitButton.textContent =
                    `Memproses foto ${i + 1}/8...`;

            }


            const file =
                photoInputs[i].files[0];


            const base64 =
                await fileToBase64(file);


            payload.foto.push({

                namaFile:
                    file.name,

                mimeType:
                    file.type || "image/jpeg",

                data:
                    base64,

                deskripsi:
                    textAreas[i].value.trim()

            });

        }


        /*
         * ============================================
         * KIRIM KE APPS SCRIPT
         * ============================================
         */

        if (submitButton) {

            submitButton.textContent =
                "Menyimpan portofolio...";

        }


        const result =
            await apiPost(
                "submitPortofolio",
                payload
            );


        console.log(
            "Response submitPortofolio:",
            result
        );


        /*
         * ============================================
         * CEK RESPONSE
         * ============================================
         */

        if (
            result &&
            result.success === true
        ) {

            const jumlahFoto =
                result.data &&
                result.data.jumlahFoto !== undefined
                    ? result.data.jumlahFoto
                    : 0;

            alert(
                "Portofolio berhasil disimpan.\n\n" +
                "Foto berhasil diupload: " +
                jumlahFoto +
                " dari 8.\n\n" +
                "PDF sedang dibuat dan diupload ke Drive..."
            );

            // Buat PDF dan ambil Blob-nya
            const pdfBlob =
                await generatePdfPreview();

            if (!pdfBlob) {
                throw new Error(
                    "PDF gagal dibuat sehingga tidak dapat diupload."
                );
            }

            // Upload PDF satu kali saja
            const uploadResult =
                await uploadPdfToDrive(
                    pdfBlob,
                    payload
                );

            console.log(
                "Hasil upload PDF:",
                uploadResult
            );

            saveStoredPortfolioPdf(pdfBlob, student);

            alert(
                "Portofolio dan PDF berhasil disimpan ke Google Drive.\n\n" +
                "PDF juga sudah ditampilkan di halaman ini agar bisa dibuka atau diunduh ulang."
            );

            return;

        }


        throw new Error(
            result?.message ||
            "Gagal menyimpan portofolio."
        );


    } catch (error) {

        console.error(
            "Submit portofolio error:",
            error
        );


        alert(
            error.message ||
            "Terjadi kesalahan saat menyimpan portofolio."
        );


    } finally {

        if (submitButton) {

            submitButton.disabled = false;

            submitButton.textContent =
                originalButtonText ||
                "Simpan Portofolio";

        }

    }

}

function fileToBase64(file) {

    return new Promise(
        function(resolve, reject) {

            const reader =
                new FileReader();


            reader.onload = function() {

                const result =
                    String(reader.result || "");


                /*
                 * Hasil FileReader:
                 *
                 * data:image/jpeg;base64,XXXXXXX
                 *
                 * Kita hanya membutuhkan:
                 *
                 * XXXXXXX
                 */

                const commaIndex =
                    result.indexOf(",");


                if (commaIndex === -1) {

                    reject(
                        new Error(
                            "Format file tidak valid."
                        )
                    );

                    return;
                }


                resolve(
                    result.substring(
                        commaIndex + 1
                    )
                );

            };


            reader.onerror = function() {

                reject(
                    new Error(
                        "Gagal membaca file: " +
                        file.name
                    )
                );

            };


            reader.readAsDataURL(file);

        }
    );

}


function getInputValue(id) {

    const element =
        document.getElementById(id);


    if (!element) {

        return "";

    }


    return String(
        element.value || ""
    ).trim();

}

function formatDateIndonesia(dateString) {
    if (!dateString) return "-";

    const date = new Date(dateString + "T00:00:00");
    if (Number.isNaN(date.getTime())) return dateString;

    const options = { day: "2-digit", month: "long", year: "numeric" };
    return date.toLocaleDateString("id-ID", options);
}


async function generatePdfPreview() {

    const student = getPdfStudentData();

    if (!student) {
        alert("Data siswa tidak ditemukan.");
        return null;
    }

    const photoInputs =
        document.querySelectorAll(
            "#photoInputs input[type='file']"
        );

    const textAreas =
        document.querySelectorAll(
            "#photoInputs textarea"
        );

    if (
        photoInputs.length !== 8 ||
        textAreas.length !== 8
    ) {
        alert("Input foto atau deskripsi belum lengkap.");
        return null;
    }

    const photos = [];

    const profileFile =
        document.getElementById("profilePhoto")
            ?.files?.[0];

    try {

        const profileImage =
            profileFile
                ? await convertImageToJpeg(profileFile)
                : null;

        // =========================================
        // SIAPKAN 8 FOTO
        // =========================================

        for (let i = 0; i < 8; i++) {

            const file =
                photoInputs[i].files[0];

            const description =
                textAreas[i].value.trim();

            if (!file) {
                alert(`Foto ${i + 1} belum dipilih.`);
                return null;
            }

            if (!description) {
                alert(
                    `Deskripsi foto ${i + 1} belum diisi.`
                );
                return null;
            }

            const imageData =
                await convertImageToJpeg(file);

            const imageMeta =
                await loadImageDimensions(imageData);

            photos.push({
                image: imageData,
                description: description,
                width: imageMeta.width,
                height: imageMeta.height
            });

        }

        // =========================================
        // CEK LIBRARY JSPDF
        // =========================================

        if (!window.jspdf) {

            alert(
                "Library jsPDF belum berhasil dimuat."
            );

            return null;

        }

        const { jsPDF } =
            window.jspdf;

        // =========================================
        // BUAT PDF
        // =========================================

        const pdf =
            new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4"
            });

        const pageWidth = 210;
        const pageHeight = 297;
        const margin = 12;

        const profileMeta =
            profileImage
                ? await loadImageDimensions(profileImage)
                : null;

        // Halaman biodata
        drawCvPage(
            pdf,
            student,
            profileImage,
            profileMeta,
            pageWidth,
            pageHeight,
            margin
        );

        // Halaman dokumentasi
        pdf.addPage();

        drawPortfolioGalleryPage(
            pdf,
            photos,
            pageWidth,
            pageHeight,
            margin
        );

    // =========================================
    // BUAT BLOB PDF
    // =========================================

    const pdfBlob = pdf.output("blob");

    // Jangan menggunakan pdf.save() di sini.
    // Jangan upload PDF di fungsi ini.

    // PDF Blob dikembalikan ke tombol Preview
    // atau proses Simpan Portofolio.

    return pdfBlob;

    } catch (error) {

        console.error(
            "Gagal membuat PDF:",
            error
        );

        alert(
            error.message ||
            "PDF gagal dibuat."
        );

        return null;

    }

}

function drawCvPage(pdf, student, profileImage, profileMeta, pageWidth, pageHeight, margin) {
    const leftWidth = 48;
    const rightWidth = pageWidth - leftWidth - margin * 2;
    const xLeft = margin;
    const xRight = margin + leftWidth + 8;

    pdf.setFillColor(245, 247, 251);
    pdf.rect(0, 0, pageWidth, pageHeight, "F");

    const profileBoxX = xLeft;
    const profileBoxY = 14;
    const profileBoxW = leftWidth;
    const profileBoxH = 42;

    pdf.setDrawColor(200, 200, 200);
    pdf.rect(profileBoxX, profileBoxY, profileBoxW, profileBoxH, "S");

    if (profileImage && profileMeta) {
        const fit = fitImageRect(profileMeta.width, profileMeta.height, profileBoxW - 6, profileBoxH - 6);
        const imgX = profileBoxX + (profileBoxW - fit.width) / 2;
        const imgY = profileBoxY + (profileBoxH - fit.height) / 2;
        pdf.addImage(profileImage, "JPEG", imgX, imgY, fit.width, fit.height, undefined, "FAST");
    } else {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10);
        pdf.text("FOTO", profileBoxX + profileBoxW / 2, profileBoxY + 20, { align: "center" });
    }

    pdf.setFillColor(32, 52, 94);
    pdf.rect(xLeft, profileBoxY + profileBoxH + 8, leftWidth, 8, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("DATA PRIBADI", xLeft + 4, profileBoxY + profileBoxH + 14);
    pdf.setTextColor(0, 0, 0);

    const tempatLahir = document.getElementById("tempatLahir")?.value || "-";
    const tanggalLahir = document.getElementById("tanggalLahir")?.value || "-";
    const tanggalLahirText = tanggalLahir !== "-" ? formatDateIndonesia(tanggalLahir) : "-";

    const leftData = [
        ["Nama :", student.nama || "-"],
        ["Tempat Lahir :", tempatLahir],
        ["Tanggal Lahir :", tanggalLahirText],
        ["Jenis Kelamin :", document.getElementById("jenisKelamin")?.value || "-"],
        ["Agama :", document.getElementById("agama")?.value || "-"],
        ["Status Perkawinan :", document.getElementById("statusPerkawinan")?.value || "-"],
        ["Alamat :", document.getElementById("alamat")?.value || "-"],
        ["Kota :", document.getElementById("kota")?.value || "-"],
        ["Nomor HP :", document.getElementById("noHp")?.value || "-"],
        ["Email :", document.getElementById("email")?.value || "-"],
        ["Hobi :", document.getElementById("hobi")?.value || "-"],
    ];

    let leftY = profileBoxY + profileBoxH + 22;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    leftData.forEach(([label, value]) => {
        const wrapped = pdf.splitTextToSize(`${label} ${value}`, leftWidth - 5);
        pdf.text(wrapped, xLeft + 3, leftY);
        leftY += wrapped.length * 3.6 + 1.1;
    });

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(15);
    pdf.text("DAFTAR RIWAYAT HIDUP", xRight, 18);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);
    pdf.text((student.nama || "Nama Siswa").toUpperCase(), xRight, 30);

    const sections = [
        { title: "TENTANG SAYA", content: document.getElementById("tentangSaya")?.value || "-" },
        { title: "RIWAYAT PENDIDIKAN", content: document.getElementById("riwayatPendidikan")?.value || "-" },
        { title: "PENGALAMAN ORGANISASI", content: document.getElementById("pengalamanOrganisasi")?.value || "-" },
        { title: "PENGALAMAN KERJA", content: document.getElementById("pengalamanKerja")?.value || "-" },
        { title: "KEAHLIAN", content: document.getElementById("keahlian")?.value || "-" }
    ];

    let rightY = 42;
    sections.forEach((section) => {
        pdf.setFillColor(0, 0, 0);
        pdf.rect(xRight, rightY, rightWidth, 7.5, "F");
        pdf.setTextColor(255, 255, 255);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10);
        pdf.text(section.title.toUpperCase(), xRight + 3, rightY + 5.2);

        rightY += 10.5;
        pdf.setTextColor(0, 0, 0);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);

        const lines = pdf.splitTextToSize(section.content, rightWidth - 4);
        pdf.text(lines, xRight + 2, rightY + 2);
        rightY += lines.length * 5.2 + 8;
    });
}

function drawPortfolioGalleryPage(
    pdf,
    photos,
    pageWidth,
    pageHeight,
    margin
) {

    // =========================================
    // BACKGROUND
    // =========================================

    pdf.setFillColor(
        245,
        247,
        251
    );

    pdf.rect(
        0,
        0,
        pageWidth,
        pageHeight,
        "F"
    );


    // =========================================
    // JUDUL
    // =========================================

    pdf.setFont(
        "helvetica",
        "bold"
    );

    pdf.setFontSize(18);

    pdf.setTextColor(
        0,
        0,
        0
    );

    pdf.text(
        "PORTOFOLIO KEGIATAN PKL",
        pageWidth / 2,
        18,
        {
            align: "center"
        }
    );


    // =========================================
    // GRID 2 KOLOM
    // =========================================

    const gap = 8;

    const cardWidth =
        (
            pageWidth -
            margin * 2 -
            gap
        ) / 2;


    const cardHeight = 52;

    const startY = 30;


    // =========================================
    // FOTO
    // =========================================

    photos.forEach(
        function(photo, index) {

            /*
             * Posisi kolom:
             *
             * 0 1
             * 2 3
             * 4 5
             * 6 7
             */

            const col =
                index % 2;


            const row =
                Math.floor(
                    index / 2
                );


            /*
             * POSISI X
             *
             * INI BAGIAN YANG DIPERBAIKI
             */

            const x =
                margin +
                col *
                (
                    cardWidth +
                    gap
                );


            const y =
                startY +
                row *
                (
                    cardHeight +
                    gap
                );


            // =================================
            // BORDER KARTU
            // =================================

            pdf.setDrawColor(
                180,
                180,
                180
            );

            pdf.rect(
                x,
                y,
                cardWidth,
                cardHeight,
                "S"
            );


            // =================================
            // FOTO
            // =================================

            try {

                const boxWidth =
                    cardWidth - 8;

                const boxHeight =
                    32;


                const fit =
                    fitImageRect(
                        photo.width,
                        photo.height,
                        boxWidth,
                        boxHeight
                    );


                const imgX =
                    x +
                    (
                        cardWidth -
                        fit.width
                    ) / 2;


                const imgY =
                    y +
                    4 +
                    (
                        boxHeight -
                        fit.height
                    ) / 2;


                pdf.addImage(
                    photo.image,
                    "JPEG",
                    imgX,
                    imgY,
                    fit.width,
                    fit.height,
                    undefined,
                    "FAST"
                );


            } catch (error) {

                console.error(
                    "Gagal memasukkan foto " +
                    (index + 1),
                    error
                );


                pdf.setFont(
                    "helvetica",
                    "normal"
                );

                pdf.setFontSize(8);

                pdf.text(
                    "Foto gagal dimuat",
                    x +
                    cardWidth / 2,
                    y + 18,
                    {
                        align: "center"
                    }
                );

            }


            // =================================
            // JUDUL KEGIATAN
            // =================================

            pdf.setFont(
                "helvetica",
                "bold"
            );

            pdf.setFontSize(8);

            pdf.setTextColor(
                0,
                0,
                0
            );

            pdf.text(
                `Kegiatan ${index + 1}`,
                x + 3,
                y + 41
            );


            // =================================
            // DESKRIPSI
            // =================================

            pdf.setFont(
                "helvetica",
                "normal"
            );

            pdf.setFontSize(7);


            const description =
                photo.description ||
                "";


            const descLines =
                pdf.splitTextToSize(
                    description,
                    cardWidth - 10
                );


            pdf.text(
                descLines.slice(0, 2),
                x + 3,
                y + 46
            );

        }
    );

}

function fitImageRect(width, height, maxWidth, maxHeight) {
    const scale = Math.min(maxWidth / width, maxHeight / height);
    const drawWidth = width * scale;
    const drawHeight = height * scale;
    return { width: drawWidth, height: drawHeight };
}

function loadImageDimensions(dataUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.width, height: img.height });
        img.onerror = () => reject(new Error("Gambar tidak valid untuk diproses."));
        img.src = dataUrl;
    });
}

function convertImageToJpeg(file) {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();


        reader.onload = function(event) {

            const img = new Image();


            img.onload = function() {

                const canvas =
                    document.createElement("canvas");


                const maxWidth = 1600;
                const maxHeight = 1200;


                let width = img.width;
                let height = img.height;


                // Resize jika terlalu besar

                if (width > maxWidth) {

                    height =
                        height *
                        (maxWidth / width);

                    width = maxWidth;
                }


                if (height > maxHeight) {

                    width =
                        width *
                        (maxHeight / height);

                    height = maxHeight;
                }


                canvas.width = width;
                canvas.height = height;


                const ctx =
                    canvas.getContext("2d");


                ctx.drawImage(
                    img,
                    0,
                    0,
                    width,
                    height
                );


                const jpegData =
                    canvas.toDataURL(
                        "image/jpeg",
                        0.85
                    );


                resolve(jpegData);
            };


            img.onerror = function() {

                reject(
                    new Error(
                        "Gambar tidak dapat dibuka."
                    )
                );

            };


            img.src = event.target.result;
        };


        reader.onerror = function() {

            reject(
                new Error(
                    "File tidak dapat dibaca."
                )
            );

        };


        reader.readAsDataURL(file);

    });
}

function drawPdfHeader(
    pdf,
    title,
    pageWidth
) {

    pdf.setFont(
        "helvetica",
        "bold"
    );

    pdf.setFontSize(18);


    pdf.text(
        title,
        pageWidth / 2,
        13,
        {
            align: "center"
        }
    );


    pdf.setLineWidth(0.5);


    pdf.line(
        12,
        18,
        pageWidth - 12,
        18
    );
}

function drawPhotoGrid(
    pdf,
    photos,
    startIndex,
    endIndex,
    margin,
    startY
) {

    const pageWidth = 297;

    const gap = 8;


    const cardWidth =
        (pageWidth - (margin * 2) - gap) / 2;


    const cardHeight = 55;


    const imageWidth =
        cardWidth - 4;


    const imageHeight = 37;


    for (
        let i = startIndex;
        i < endIndex;
        i++
    ) {

        const photo = photos[i];


        if (!photo) {
            continue;
        }


        const position =
            i - startIndex;


        const column =
            position % 2;


        const row =
            Math.floor(position / 2);


        const x =
            margin +
            column * (cardWidth + gap);


        const y =
            startY +
            row * (cardHeight + gap);


        // ======================================
        // BORDER
        // ======================================

        pdf.setDrawColor(
            150,
            150,
            150
        );

        pdf.rect(
            x,
            y,
            cardWidth,
            cardHeight
        );


        // ======================================
        // FOTO
        // ======================================

        try {

            pdf.addImage(
                photo.image,
                "JPEG",
                x + 2,
                y + 2,
                imageWidth,
                imageHeight,
                `foto${i}`,
                "MEDIUM"
            );

        } catch (error) {

            console.error(
                `Gagal memasukkan foto ${i + 1}:`,
                error
            );

            pdf.setFontSize(8);

            pdf.text(
                "Foto gagal dimuat",
                x + cardWidth / 2,
                y + 20,
                {
                    align: "center"
                }
            );
        }


        // ======================================
        // JUDUL
        // ======================================

        pdf.setFont(
            "helvetica",
            "bold"
        );

        pdf.setFontSize(8);


        pdf.text(
            `Kegiatan ${i + 1}`,
            x + 2,
            y + imageHeight + 6
        );


        // ======================================
        // DESKRIPSI
        // ======================================

        pdf.setFont(
            "helvetica",
            "normal"
        );


        const lines =
            pdf.splitTextToSize(
                photo.description,
                cardWidth - 4
            );


        pdf.text(
            lines.slice(0, 2),
            x + 2,
            y + imageHeight + 10
        );
    }
}


function createPdfPage(
    student,
    firstPage
) {

    const page =
        document.createElement("div");


    page.className =
        "pdf-page";


    /*
     * Page 1 berisi biodata.
     *
     * Page 2 tidak perlu biodata.
     */

    let biodataHTML = "";


    if (firstPage) {

        biodataHTML = `

            <div class="pdf-biodata">

                <div class="pdf-biodata-item">
                    <span>Nama</span>
                    <strong>${escapeHtml(student.nama)}</strong>
                </div>

                <div class="pdf-biodata-item">
                    <span>NIS</span>
                    <strong>${escapeHtml(student.nis)}</strong>
                </div>

                <div class="pdf-biodata-item">
                    <span>Kelas</span>
                    <strong>${escapeHtml(student.kelas)}</strong>
                </div>

                <div class="pdf-biodata-item">
                    <span>Jurusan</span>
                    <strong>${escapeHtml(student.jurusan)}</strong>
                </div>

                <div class="pdf-biodata-item">
                    <span>Tempat PKL</span>
                    <strong>${escapeHtml(student.tempatPKL)}</strong>
                </div>

                <div class="pdf-biodata-item">
                    <span>Tahun</span>
                    <strong>${escapeHtml(student.tahun)}</strong>
                </div>

            </div>

        `;

    }


    page.innerHTML = `

        <div class="pdf-header">

            <h1>
                PORTOFOLIO PKL
            </h1>

            <div class="pdf-subtitle">
                Dokumentasi Kegiatan Praktik Kerja Lapangan
            </div>

        </div>


        ${biodataHTML}


        <div class="pdf-section-title">
            Dokumentasi Kegiatan
        </div>


        <div class="pdf-photo-grid"></div>

    `;


    /*
     * Page break setelah halaman
     */

    page.style.pageBreakAfter =
        "always";


    return page;

}

function createPhotoCard(
    imageData,
    description,
    number
) {

    const card =
        document.createElement("div");


    card.className =
        "pdf-photo-card";


    card.innerHTML = `

        <div class="pdf-photo-number">
            Kegiatan ${number}
        </div>

        <img
            src="${imageData}"
            alt="Dokumentasi kegiatan ${number}"
        >

        <div class="pdf-description">
            ${escapeHtml(description)}
        </div>

    `;


    return card;

}

function waitForImages(container) {

    const images =
        container.querySelectorAll(
            "img"
        );


    const promises =
        Array.from(images).map(
            function (img) {

                if (img.complete) {

                    return Promise.resolve();

                }


                return new Promise(
                    function (resolve) {

                        img.onload =
                            resolve;

                        img.onerror =
                            resolve;

                    }
                );

            }
        );


    return Promise.all(
        promises
    );

}

function escapeHtml(value) {

    return String(value || "")
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}

function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function (event) {
            resolve(event.target.result);
        };
        reader.onerror = function () {
            reject(new Error("Gagal membaca file gambar."));
        };
        reader.readAsDataURL(file);
    });
}
