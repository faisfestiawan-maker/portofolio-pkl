const GAS_URL = "ISI_DENGAN_URL_DEPLOY_APPS_SCRIPT_KAMU";
let currentRole = "guru";

// Inisialisasi Form Input 8 Foto
window.onload = () => {
  const container = document.getElementById("photoInputs");
  for (let i = 1; i <= 8; i++) {
    container.innerHTML += `
      <div class="photo-input-item">
        <label><strong>Foto Kegiatan ${i}</strong></label>
        <input type="file" id="imgFile${i}" accept="image/*" required>
        <input type="text" id="imgDesc${i}" placeholder="Deskripsi Kegiatan ${i}" required>
      </div>
    `;
  }
};

function setRole(role) {
  currentRole = role;
  document.getElementById("btnGuru").classList.toggle("active", role === "guru");
  document.getElementById("btnSiswa").classList.toggle("active", role === "siswa");
  document.getElementById("inputLabel").innerText = role === "guru" ? "Email Guru" : "NIS Siswa";
  document.getElementById("userInput").placeholder = role === "guru" ? "Masukkan Email..." : "Masukkan NIS...";
}

async function handleLogin(e) {
  e.preventDefault();
  const inputVal = document.getElementById("userInput").value;

  try {
    const res = await fetch(GAS_URL, {
      method: "POST",
      body: JSON.stringify({ action: "login", role: currentRole, inputVal: inputVal })
    });
    const result = await res.json();

    if (result.success) {
      if (currentRole === "siswa") {
        document.getElementById("loginCard").classList.add("hidden");
        document.getElementById("formSiswa").classList.remove("hidden");
        document.getElementById("nis").value = inputVal;
      } else {
        alert("Login Guru Berhasil! (Akses Dashboard)");
      }
    } else {
      alert("Akses Ditolak! NIS/Email tidak terdaftar di database.");
    }
  } catch (err) {
    alert("Gagal terhubung ke database!");
  }
}

async function generatePDF(e) {
  e.preventDefault();

  // 1. Isikan Data Biodata
  document.getElementById("pdfNama").innerText = document.getElementById("nama").value;
  document.getElementById("pdfNIS").innerText = document.getElementById("nis").value;
  document.getElementById("pdfKelas").innerText = document.getElementById("kelas").value;
  document.getElementById("pdfTempat").innerText = document.getElementById("tempatPKL").value;

  const page1 = document.getElementById("gridPage1");
  const page2 = document.getElementById("gridPage2");
  page1.innerHTML = ""; page2.innerHTML = "";

  // 2. Process Gambar & Deskripsi
  for (let i = 1; i <= 8; i++) {
    const file = document.getElementById(`imgFile${i}`).files[0];
    const desc = document.getElementById(`imgDesc${i}`).value;
    const imgUrl = await readAsDataURL(file);

    const cardHTML = `
      <div class="photo-card">
        <img src="${imgUrl}">
        <p><strong>Kegiatan ${i}:</strong> ${desc}</p>
      </div>
    `;

    if (i <= 4) {
      page1.innerHTML += cardHTML;
    } else {
      page2.innerHTML += cardHTML;
    }
  }

  // 3. Render PDF Menggunakan html2pdf
  const element = document.getElementById("pdfTemplate");
  const opt = {
    margin: 0,
    filename: `Portofolio_PKL_${document.getElementById("nis").value}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  html2pdf().set(opt).from(element).save();
}

function readAsDataURL(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.readAsDataURL(file);
  });
}