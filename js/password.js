/**
 * GANTI PASSWORD
 * Untuk semua peran (guru dan admin), mengganti password akun sendiri.
 */
(function () {
  "use strict";

  const session = Auth.requireLogin();
  if (!session) return;

  const root = PKLLayout.mount({
    active: "password",
    title: "Ganti Password",
    subtitle: "Ubah password akun Anda"
  });

  root.innerHTML =
    '<div class="dashboard-card admin-page" style="max-width:520px">' +
      '<div class="dashboard-card-header"><div class="card-heading"><h2>Ganti Password</h2>' +
      "<p>Gunakan minimal 8 karakter dan jangan dibagikan kepada siapa pun.</p></div></div>" +
      '<div class="dashboard-card-body">' +
        '<div class="form-group"><label for="oldPassword">Password lama</label>' +
          '<input id="oldPassword" type="password" autocomplete="current-password"></div>' +
        '<div class="form-group"><label for="newPassword">Password baru</label>' +
          '<input id="newPassword" type="password" autocomplete="new-password"></div>' +
        '<div class="form-group"><label for="confirmPassword">Ulangi password baru</label>' +
          '<input id="confirmPassword" type="password" autocomplete="new-password"></div>' +
        '<label class="field-hint" style="display:flex;gap:8px;align-items:center;margin:0 0 16px;cursor:pointer">' +
          '<input id="showPassword" type="checkbox" style="width:auto"> Tampilkan password</label>' +
        '<p class="form-error hidden" id="pwError"></p>' +
        '<p class="field-hint hidden" id="pwOk" style="color:#15803d;font-size:13px;margin:0 0 12px"></p>' +
        '<button type="button" class="btn btn-primary" id="btnSavePassword">Simpan password</button>' +
      "</div></div>";

  const $ = function (id) { return document.getElementById(id); };
  const fields = ["oldPassword", "newPassword", "confirmPassword"];

  $("showPassword").addEventListener("change", function (e) {
    fields.forEach(function (id) { $(id).type = e.target.checked ? "text" : "password"; });
  });

  function showError(message) {
    $("pwOk").classList.add("hidden");
    $("pwError").textContent = message;
    $("pwError").classList.remove("hidden");
  }

  $("btnSavePassword").addEventListener("click", async function () {
    $("pwError").classList.add("hidden");
    $("pwOk").classList.add("hidden");

    const oldPassword = $("oldPassword").value;
    const newPassword = $("newPassword").value;
    if (!oldPassword || !newPassword) return showError("Password lama dan password baru wajib diisi.");
    if (newPassword.trim().length < 8) return showError("Password baru minimal 8 karakter.");
    if (newPassword !== $("confirmPassword").value) return showError("Ulangi password baru tidak sama.");
    if (newPassword === oldPassword) return showError("Password baru harus berbeda dari password lama.");

    const btn = $("btnSavePassword");
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
    try {
      const r = await apiPost("changePassword", { oldPassword: oldPassword, newPassword: newPassword });
      if (!r || r.success !== true) {
        const message = (r && r.message) || "Gagal mengganti password.";
        if (/sesi/i.test(message)) {
          clearGuruSession();
          window.location.replace("index.html");
          return;
        }
        throw new Error(message);
      }
      fields.forEach(function (id) { $(id).value = ""; });
      $("pwOk").textContent = "Password berhasil diganti. Gunakan password baru saat login berikutnya.";
      $("pwOk").classList.remove("hidden");
    } catch (e) {
      showError(e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "Simpan password";
    }
  });
})();