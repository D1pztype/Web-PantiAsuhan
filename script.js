// ============================================================================
// CONTROLLER APLIKASI PANTI ASUHAN MARANATHA
// Terintegrasi Penuh dengan Backend PHP & Database PDO (api.php)
// ============================================================================

let currentDonationNominal = 50000;
let activeSantriFilter = 'ALL';
let activeAlumniFilter = 'ALL';
let currentDonasiPage = 1;
const DONASI_PAGE_SIZE = 5;

let currentUserSession = null;

const cachedData = {
  anak: [],
  jejak: [],
  alumni: [],
  donasi: [],
  donasiBarang: [],
  pengeluaran: [],
  berita: [],
  galeri: [],
  users: [],
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRupiah(angka) {
  const num = Number(angka) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

function formatDateIndo(isoOrDate) {
  if (!isoOrDate) return '-';
  const d = new Date(isoOrDate);
  if (isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function terbilangAngka(n) {
  const angka = Math.floor(Number(n) || 0);
  if (angka === 0) return 'Nol';
  const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

  function convert(x) {
    if (x < 12) return satuan[x];
    if (x < 20) return convert(x - 10) + ' Belas';
    if (x < 100) return convert(Math.floor(x / 10)) + ' Puluh' + (x % 10 ? ' ' + convert(x % 10) : '');
    if (x < 200) return 'Seratus' + (x % 100 ? ' ' + convert(x % 100) : '');
    if (x < 1000) return convert(Math.floor(x / 100)) + ' Ratus' + (x % 100 ? ' ' + convert(x % 100) : '');
    if (x < 2000) return 'Seribu' + (x % 1000 ? ' ' + convert(x % 1000) : '');
    if (x < 1000000) return convert(Math.floor(x / 1000)) + ' Ribu' + (x % 1000 ? ' ' + convert(x % 1000) : '');
    if (x < 1000000000) return convert(Math.floor(x / 1000000)) + ' Juta' + (x % 1000000 ? ' ' + convert(x % 1000000) : '');
    return convert(Math.floor(x / 1000000000)) + ' Miliar' + (x % 1000000000 ? ' ' + convert(x % 1000000000) : '');
  }
  return convert(angka).trim() + ' Rupiah';
}

function showToast(pesan) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = pesan;
  toast.style.display = 'block';
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.style.display = 'none';
  }, 3400);
}

// ============================================================================
// POPULASI SCROLL MENU ANGKA SAJA (Select Dropdowns)
// ============================================================================
function populateNumberSelect(selectId, min, max, step, defaultVal) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  let html = '';
  for (let i = min; i <= max; i += step) {
    const val = Number.isInteger(step) ? i : Number(i.toFixed(1));
    const selectedAttr = val === defaultVal ? ' selected' : '';
    html += `<option value="${val}"${selectedAttr}>${val}</option>`;
  }
  sel.innerHTML = html;
}

function initAllNumberDropdowns() {
  populateNumberSelect('anak-usia', 5, 22, 1, 14);
  populateNumberSelect('jejak-tb', 90, 195, 1, 164);
  populateNumberSelect('jejak-bb', 15, 110, 1, 52);
  populateNumberSelect('akad-peringkat', 1, 50, 1, 3);
  populateNumberSelect('akad-jumlah-siswa', 10, 50, 1, 32);
  populateNumberSelect('akad-nilai', 50, 100, 1, 88);
  populateNumberSelect('alumni-tahun', 2015, 2030, 1, 2026);
}

// ============================================================================
// INISIALISASI APLIKASI & KONEKSI KE PHP DATABASE
// ============================================================================
document.addEventListener('DOMContentLoaded', async () => {
  initAllNumberDropdowns();

  try {
    const stats = await apiRequest('public_stats');
    renderHomeStatsFromValues(stats.anakCount, stats.totalDonasi);
    cachedData.berita = stats.berita || [];
    cachedData.galeri = stats.galeri || [];
    renderHomeBeritaAndGaleri();

    if (stats.user) {
      currentUserSession = stats.user;
      applyAuthenticatedUserUI(stats.user);
      await loadDashboardDataFromPhp();
    }
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Pastikan membuka aplikasi lewat server PHP.');
  }
});

function renderHomeStatsFromValues(anakCount, totalDonasi) {
  const elAnak = document.getElementById('home-stat-anak');
  const elDonasi = document.getElementById('home-stat-donasi');
  if (elAnak) elAnak.textContent = `${Number(anakCount) || 0} Anak`;
  if (elDonasi) elDonasi.textContent = formatRupiah(totalDonasi || 0);
}

async function loadDashboardDataFromPhp() {
  const data = await apiRequest('dashboard_data');
  currentUserSession = data.user;
  cachedData.anak = data.anak || [];
  cachedData.jejak = data.jejak || [];
  cachedData.alumni = data.alumni || [];
  cachedData.donasi = data.donasi || [];
  cachedData.donasiBarang = data.donasiBarang || [];
  cachedData.pengeluaran = data.pengeluaran || [];
  cachedData.berita = data.berita || [];
  cachedData.galeri = data.galeri || [];
  cachedData.users = data.users || [];

  const totalDonasi = cachedData.donasi.reduce((s, d) => s + (Number(d.nominal) || 0), 0);
  renderHomeStatsFromValues(cachedData.anak.length, totalDonasi);
  renderHomeBeritaAndGaleri();

  renderBerandaMetrics();
  renderBukuIndukTable();
  populateAnakSelectors();
  renderJejakDetailForSelected();
  renderAlumniTable();
  renderDonasiMetricsAndTable();
  renderAdminKonten();
  renderAkunListModal();
}

// ============================================================================
// 1. NAVIGASI UTAMA & PROTEKSI SESI PHP (DENGAN ANIMASI SMOOTH)
// ============================================================================
function switchMainView(viewId) {
  document.querySelectorAll('.view-section').forEach((sec) => {
    if (sec.id === viewId) {
      sec.classList.remove('active');
      void sec.offsetWidth; // trigger reflow agar animasi selalu berputar halus
      sec.classList.add('active');
    } else {
      sec.classList.remove('active');
    }
  });

  if (viewId === 'view-donasi') {
    resetDonasiChoice();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function enterPortalSim() {
  if (currentUserSession) {
    applyAuthenticatedUserUI(currentUserSession);
    openAdminModule('admin-beranda');
  } else {
    showLoginError('');
    switchMainView('view-login');
  }
}

function openAdminModule(moduleId) {
  if (!currentUserSession) {
    showToast('Silakan masuk menggunakan akun pengurus terlebih dahulu.');
    switchMainView('view-login');
    return;
  }

  applyAuthenticatedUserUI(currentUserSession);
  if (!document.getElementById('view-admin').classList.contains('active')) {
    switchMainView('view-admin');
  }

  document.querySelectorAll('.admin-module').forEach((mod) => {
    if (mod.id === moduleId) {
      mod.classList.remove('active');
      void mod.offsetWidth;
      mod.classList.add('active');
    } else {
      mod.classList.remove('active');
    }
  });

  const navMap = {
    'admin-beranda': 'admin-beranda',
    'admin-input-anak': 'admin-beranda',
    'admin-jejak': 'admin-jejak',
    'admin-input-jejak': 'admin-jejak',
    'admin-alumni': 'admin-alumni',
    'admin-input-alumni': 'admin-alumni',
    'admin-donasi': 'admin-donasi',
  };
  const activeNavKey = navMap[moduleId] || moduleId;

  document.querySelectorAll('.sidebar-nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-admin-nav') === activeNavKey);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================================
// 2. SISTEM LOGIN ASLI PHP & LOGOUT
// ============================================================================
function showLoginError(msg) {
  const box = document.getElementById('login-error-box');
  if (!box) return;
  if (!msg) {
    box.style.display = 'none';
    box.textContent = '';
  } else {
    box.style.display = 'block';
    box.textContent = msg;
  }
}

function fillLoginCredentials(username, password) {
  document.getElementById('login-username').value = username;
  document.getElementById('login-password').value = password;
  showLoginError('');
  showToast(`Kredensial "${username}" diisi. Klik Masuk ke Panel Pengurus.`);
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  showLoginError('');

  const identifier = document.getElementById('login-username')?.value || '';
  const password = document.getElementById('login-password')?.value || '';

  try {
    const res = await apiRequest('login', 'POST', { identifier, password });
    currentUserSession = res.user;
    applyAuthenticatedUserUI(res.user);
    await loadDashboardDataFromPhp();
    showToast(`Login berhasil! Selamat datang, ${res.user.fullName}.`);
    openAdminModule('admin-beranda');
  } catch (err) {
    showLoginError(err.message || 'Gagal login.');
  }
}

function applyAuthenticatedUserUI(user) {
  if (!user) return;
  const initials = (user.fullName || user.username || 'A').trim().charAt(0).toUpperCase();
  const elInit = document.getElementById('sidebar-user-initials');
  const elName = document.getElementById('sidebar-user-name');
  const elRole = document.getElementById('sidebar-user-role');
  const elStatus = document.getElementById('sidebar-user-status');
  const elWelcome = document.getElementById('welcome-admin-heading');

  if (elInit) elInit.textContent = initials;
  if (elName) elName.textContent = user.fullName;
  if (elRole) elRole.textContent = user.roleTitle;
  if (elStatus) elStatus.textContent = user.status || 'Admin Aktif';
  if (elWelcome) elWelcome.textContent = `Selamat Datang kembali, ${user.fullName}`;
}

async function handleLogout() {
  try {
    await apiRequest('logout', 'POST', {});
  } catch (err) {
    console.warn(err);
  }
  currentUserSession = null;
  document.getElementById('login-password').value = '';
  showToast('Anda telah keluar dari sesi Portal SIM.');
  switchMainView('view-login');
}

// ============================================================================
// 3. FORM DONASI PUBLIK (TERINTEGRASI PHP)
// ============================================================================
function selectPresetNominal(nominal, buttonEl) {
  currentDonationNominal = nominal;
  const manualInput = document.getElementById('input-nominal-manual');
  if (manualInput) manualInput.value = nominal;

  document.querySelectorAll('.nominal-preset-btn').forEach((btn) => {
    btn.classList.remove('selected');
  });
  if (buttonEl) buttonEl.classList.add('selected');
}

function updateManualNominal(val) {
  const parsed = parseInt(val, 10);
  if (!isNaN(parsed) && parsed > 0) {
    currentDonationNominal = parsed;
    document.querySelectorAll('.nominal-preset-btn').forEach((btn) => {
      btn.classList.remove('selected');
    });
  }
}

function setDonasiStep(step) {
  if (step >= 2 && (!currentDonationNominal || currentDonationNominal < 1000)) {
    showToast('Masukkan nominal donasi minimal Rp 1.000.');
    return;
  }

  for (let i = 1; i <= 4; i++) {
    const pane = document.getElementById(`donasi-step-${i}`);
    if (pane) {
      if (i === step) {
        pane.classList.remove('active');
        void pane.offsetWidth;
        pane.classList.add('active');
      } else {
        pane.classList.remove('active');
      }
    }
  }

  const s1 = document.getElementById('stepper-1');
  const s2 = document.getElementById('stepper-2');
  const s3 = document.getElementById('stepper-3');
  const c1 = document.getElementById('stepper-circle-1');
  const c2 = document.getElementById('stepper-circle-2');
  const c3 = document.getElementById('stepper-circle-3');

  if (s1 && s2 && s3 && c1 && c2 && c3) {
    s1.className = 'stepper-item ' + (step === 1 ? 'active' : 'done');
    s2.className = 'stepper-item ' + (step === 2 || step === 3 ? 'active' : step > 3 ? 'done' : '');
    s3.className = 'stepper-item ' + (step === 4 ? 'active' : '');

    c1.textContent = step > 1 ? '✓' : '1';
    c2.textContent = step > 3 ? '✓' : '2';
    c3.textContent = '3';
  }

  const formattedNominal = formatRupiah(currentDonationNominal);
  const elStep2 = document.getElementById('display-nominal-step2');
  if (elStep2) elStep2.textContent = formattedNominal;

  const selectedMethod = document.querySelector('input[name="metode_bayar"]:checked')?.value || 'QRIS';
  const akad = document.getElementById('donatur-akad')?.value || 'Donasi Pendidikan';
  const elQrisNominal = document.getElementById('qris-nominal');
  const elQrisMetode = document.getElementById('qris-metode');
  const elQrisAkad = document.getElementById('qris-akad');
  if (elQrisNominal) elQrisNominal.textContent = formattedNominal;
  if (elQrisMetode) elQrisMetode.textContent = selectedMethod;
  if (elQrisAkad) elQrisAkad.textContent = akad;
}

async function confirmDonationAndSave() {
  const namaDonatur = document.getElementById('donatur-nama')?.value.trim() || 'Donatur Anonim';
  const telp = document.getElementById('donatur-telp')?.value.trim() || '-';
  const email = document.getElementById('donatur-email')?.value.trim() || '-';
  const pesan = document.getElementById('donatur-pesan')?.value.trim() || '-';
  const akad = document.getElementById('donatur-akad')?.value || 'Donasi Pendidikan';
  const kanal = document.querySelector('input[name="metode_bayar"]:checked')?.value || 'QRIS';

  try {
    const res = await apiRequest('donasi_submit_public', 'POST', {
      namaDonatur,
      akad,
      telp,
      email,
      pesan,
      nominal: Number(currentDonationNominal) || 50000,
      kanal,
    });

    const stats = await apiRequest('public_stats');
    renderHomeStatsFromValues(stats.anakCount, stats.totalDonasi);
    if (currentUserSession) {
      await loadDashboardDataFromPhp();
    }

    document.getElementById('rincian-resi').textContent = res.noResi;
    document.getElementById('rincian-nominal').textContent = formatRupiah(currentDonationNominal);
    document.getElementById('rincian-akad').textContent = akad;
    document.getElementById('rincian-nama').textContent = namaDonatur;
    document.getElementById('rincian-telp').textContent = telp;
    document.getElementById('rincian-email').textContent = email;
    document.getElementById('rincian-pesan').textContent = pesan;

    setDonasiStep(4);
    showToast(`Terima kasih! Donasi ${res.noResi} berhasil disimpan ke database PHP.`);
  } catch (err) {
    showToast(err.message);
  }
}

function resetDonasiChoice() {
  const choice = document.getElementById('donasi-mode-choice');
  const danaFlow = document.getElementById('donasi-dana-flow');
  const barangFlow = document.getElementById('donasi-barang-flow');
  const eyebrow = document.getElementById('donasi-card-eyebrow');

  if (danaFlow) danaFlow.style.display = 'none';
  if (barangFlow) barangFlow.style.display = 'none';
  if (eyebrow) eyebrow.textContent = 'Form Donasi';

  if (choice) {
    choice.classList.remove('active');
    void choice.offsetWidth;
    choice.classList.add('active');
  }
}

function selectDonationMode(mode) {
  const choice = document.getElementById('donasi-mode-choice');
  const danaFlow = document.getElementById('donasi-dana-flow');
  const barangFlow = document.getElementById('donasi-barang-flow');
  const eyebrow = document.getElementById('donasi-card-eyebrow');

  if (choice) choice.classList.remove('active');

  if (mode === 'barang') {
    if (danaFlow) danaFlow.style.display = 'none';
    if (barangFlow) barangFlow.style.display = 'flex';
    if (eyebrow) eyebrow.textContent = 'Donasi Barang';
    setDonasiBarangStep(1);
  } else {
    if (barangFlow) barangFlow.style.display = 'none';
    if (danaFlow) danaFlow.style.display = 'flex';
    if (eyebrow) eyebrow.textContent = 'Donasi Dana';
    setDonasiStep(1);
  }
}

function setDonasiBarangStep(step) {
  for (let i = 1; i <= 3; i++) {
    const pane = document.getElementById(`donasi-barang-step-${i}`);
    if (!pane) continue;
    if (i === step) {
      pane.classList.remove('active');
      void pane.offsetWidth;
      pane.classList.add('active');
    } else {
      pane.classList.remove('active');
    }
  }
}

function previewDonasiBarangFoto(event) {
  const file = event.target.files?.[0];
  const wrap = document.getElementById('barang-foto-preview-wrap');
  const img = document.getElementById('barang-foto-preview-img');
  if (!wrap || !img) return;
  if (!file) {
    wrap.style.display = 'none';
    img.src = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    img.src = e.target.result;
    wrap.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

async function submitDonasiBarang(event) {
  event.preventDefault();
  const namaPengirim = document.getElementById('barang-nama-pengirim')?.value.trim() || '';
  const emailPengirim = document.getElementById('barang-email')?.value.trim() || '';
  const jenisBarang = document.getElementById('barang-jenis')?.value.trim() || '';
  const noResi = document.getElementById('barang-no-resi')?.value.trim() || '';
  const fotoInput = document.getElementById('barang-foto');
  const btn = document.getElementById('btn-submit-donasi-barang');

  if (!namaPengirim || !emailPengirim || !jenisBarang || !noResi || !fotoInput?.files?.length) {
    showToast('Mohon lengkapi nama pengirim, email, jenis barang, no resi, dan foto bukti.');
    return;
  }

  const formData = new FormData();
  formData.append('namaPengirim', namaPengirim);
  formData.append('emailPengirim', emailPengirim);
  formData.append('jenisBarang', jenisBarang);
  formData.append('noResi', noResi);
  formData.append('foto', fotoInput.files[0]);

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Mengirim Konfirmasi...';
  }

  try {
    await apiUploadFile('donasi_barang_submit', formData);
    document.getElementById('barang-rincian-nama').textContent = namaPengirim;
    document.getElementById('barang-rincian-email').textContent = emailPengirim;
    document.getElementById('barang-rincian-jenis').textContent = jenisBarang;
    document.getElementById('barang-rincian-resi').textContent = noResi;

    event.target.reset();
    const wrap = document.getElementById('barang-foto-preview-wrap');
    if (wrap) wrap.style.display = 'none';

    if (currentUserSession) {
      await loadDashboardDataFromPhp();
    }

    setDonasiBarangStep(3);
    showToast('Konfirmasi donasi barang berhasil dikirim!');
  } catch (err) {
    showToast(err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Konfirmasi';
    }
  }
}

// ============================================================================
// 4. MODUL BERANDA ADMIN & BUKU INDUK DIGITAL (INPUT KELAS SAJA)
// ============================================================================
function renderBerandaMetrics() {
  const anakList = cachedData.anak;
  const putra = anakList.filter((a) => a.gender === 'Putra').length;
  const putri = anakList.filter((a) => a.gender === 'Putri').length;

  document.getElementById('metric-total-anak').textContent = anakList.length;
  document.getElementById('metric-breakdown-anak').textContent = `${putra} Putra / ${putri} Putri`;

  const alumniList = cachedData.alumni;
  const kerja = alumniList.filter((al) => al.kategori_status === 'KERJA').length;
  const kuliah = alumniList.filter((al) => al.kategori_status === 'KULIAH').length;
  const usaha = alumniList.filter((al) => al.kategori_status === 'USAHA').length;

  document.getElementById('metric-total-alumni').textContent = alumniList.length;
  document.getElementById('metric-breakdown-alumni').textContent = `${kerja} Kerja / ${kuliah} Kuliah / ${usaha} Usaha`;

  const totalDonasi = cachedData.donasi.reduce((acc, d) => acc + (Number(d.nominal) || 0), 0);
  const pendingCount = cachedData.donasi.filter((d) => d.status_verifikasi !== 'Terverifikasi').length;
  document.getElementById('metric-total-donasi').textContent = formatRupiah(totalDonasi);
  document.getElementById('metric-breakdown-donasi').textContent =
    `${cachedData.donasi.length} Transaksi (${pendingCount} Menunggu Verifikasi)`;

  document.getElementById('count-anak-all').textContent = anakList.length;
  document.getElementById('count-anak-sd').textContent = anakList.filter((a) => a.jenjang === 'SD').length;
  document.getElementById('count-anak-smp').textContent = anakList.filter((a) => a.jenjang === 'SMP').length;
  document.getElementById('count-anak-sma').textContent = anakList.filter((a) => a.jenjang === 'SMA').length;
}

function filterSantriJenjang(jenjang, btnEl) {
  activeSantriFilter = jenjang;
  if (btnEl) {
    btnEl.parentElement.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  renderBukuIndukTable();
}

function renderBukuIndukTable() {
  const tbody = document.getElementById('tbody-buku-induk');
  if (!tbody) return;

  const search = (document.getElementById('admin-global-search')?.value || '').trim().toLowerCase();
  const filtered = cachedData.anak.filter((a) => {
    const matchJenjang = activeSantriFilter === 'ALL' || a.jenjang === activeSantriFilter;
    const hay = `${a.no_induk} ${a.nama} ${a.kelas} ${a.asal} ${a.wali}`.toLowerCase();
    const matchSearch = !search || hay.includes(search);
    return matchJenjang && matchSearch;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#8b716e;padding:28px;">Belum ada data anak asuh yang sesuai.</td></tr>`;
  } else {
    tbody.innerHTML = filtered.map((a) => `
      <tr>
        <td class="induk-code">${escapeHtml(a.no_induk)}</td>
        <td>
          <strong>${escapeHtml(a.nama)}</strong><br />
          <span style="font-size:11px;color:#8b716e;">${escapeHtml(a.gender)} (${escapeHtml(a.jenjang)})</span>
        </td>
        <td>
          <strong>${escapeHtml(a.usia)} Tahun</strong><br />
          <span style="font-size:12px;color:#58413f;">${escapeHtml(a.kelas)}</span>
        </td>
        <td>
          <strong>${escapeHtml(a.asal)}</strong><br />
          <span style="font-size:12px;color:#8b716e;">Wali: ${escapeHtml(a.wali)}</span>
        </td>
        <td><span class="status-pill-green">${escapeHtml(a.status || 'Asrama Aktif')}</span></td>
        <td>
          <div class="table-action-group">
            <button type="button" class="btn-table-action" onclick="editAnak(${a.id})">Edit</button>
            <button type="button" class="btn-table-action danger" onclick="deleteAnak(${a.id})">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  document.getElementById('footer-info-anak').textContent =
    `Menampilkan ${filtered.length} dari ${cachedData.anak.length} total anak asuh terdaftar`;
}

function prepareAnakForm() {
  document.getElementById('anak-edit-id').value = '';
  document.getElementById('anak-nama').value = '';
  document.getElementById('anak-induk').value = `MR-2026-${String(cachedData.anak.length + 1).padStart(3, '0')}`;
  document.getElementById('anak-gender').value = 'Putra';
  document.getElementById('anak-jenjang').value = 'SMP';
  document.getElementById('anak-usia').value = '14';
  document.getElementById('anak-kelas').value = 'Kelas 8';
  document.getElementById('anak-asal').value = '';
  document.getElementById('anak-wali').value = '';
  document.getElementById('anak-form-breadcrumb').textContent = 'Input Anak Asuh Baru';
  document.getElementById('anak-form-title').textContent = 'Formulir Pendaftaran Anak Asuh Baru';
  const btnDel = document.getElementById('btn-delete-anak-form');
  if (btnDel) btnDel.style.display = 'none';
  openAdminModule('admin-input-anak');
}

function editAnak(id) {
  const item = cachedData.anak.find((a) => Number(a.id) === Number(id));
  if (!item) return;
  document.getElementById('anak-edit-id').value = item.id;
  document.getElementById('anak-nama').value = item.nama;
  document.getElementById('anak-induk').value = item.no_induk;
  document.getElementById('anak-gender').value = item.gender || 'Putra';
  document.getElementById('anak-jenjang').value = item.jenjang || 'SMP';
  document.getElementById('anak-usia').value = String(parseInt(item.usia, 10) || 14);
  document.getElementById('anak-kelas').value = item.kelas || 'Kelas 8';
  document.getElementById('anak-asal').value = item.asal;
  document.getElementById('anak-wali').value = item.wali;
  document.getElementById('anak-form-breadcrumb').textContent = `Edit Data (${item.no_induk})`;
  document.getElementById('anak-form-title').textContent = `Edit Data Anak Asuh: ${item.nama}`;
  const btnDel = document.getElementById('btn-delete-anak-form');
  if (btnDel) btnDel.style.display = 'inline-flex';
  openAdminModule('admin-input-anak');
}

async function submitAnakForm() {
  if (!document.getElementById('anak-validasi').checked) {
    showToast('Harap centang kotak validasi data terlebih dahulu.');
    return;
  }

  const id = document.getElementById('anak-edit-id').value;
  const nama = document.getElementById('anak-nama').value.trim();
  const noInduk = document.getElementById('anak-induk').value.trim();
  const gender = document.getElementById('anak-gender').value;
  const jenjang = document.getElementById('anak-jenjang').value;
  const usia = Number(document.getElementById('anak-usia').value);
  const kelas = document.getElementById('anak-kelas').value;
  const asal = document.getElementById('anak-asal').value.trim();
  const wali = document.getElementById('anak-wali').value.trim();

  if (!nama || !noInduk || !asal || !wali) {
    showToast('Mohon lengkapi seluruh kolom data anak asuh.');
    return;
  }

  try {
    await apiRequest('anak_save', 'POST', {
      id: id ? Number(id) : 0,
      noInduk,
      nama,
      gender,
      usia,
      kelas,
      jenjang,
      asal,
      wali,
    });
    await loadDashboardDataFromPhp();
    showToast(id ? `Data "${nama}" berhasil diperbarui!` : `Data "${nama}" berhasil disimpan ke database PHP!`);
    openAdminModule('admin-beranda');
  } catch (err) {
    showToast(err.message);
  }
}

let pendingDeleteAnakId = null;

function deleteAnak(id) {
  const item = cachedData.anak.find((a) => Number(a.id) === Number(id));
  if (!item) {
    showToast('Data anak asuh tidak ditemukan.');
    return;
  }

  pendingDeleteAnakId = Number(item.id);
  const msgEl = document.getElementById('confirm-delete-message');
  if (msgEl) {
    msgEl.innerHTML = `Apakah Anda yakin ingin menghapus data anak asuh <strong>${escapeHtml(item.nama)}</strong> (No. Induk: <strong>${escapeHtml(item.no_induk)}</strong>)? Seluruh riwayat rekam jejak anak ini juga akan dihapus permanen.`;
  }

  const modal = document.getElementById('modal-confirm-delete');
  if (modal) {
    modal.classList.add('open');
  }
}

function deleteAnakFromForm() {
  const id = Number(document.getElementById('anak-edit-id')?.value || 0);
  if (id > 0) {
    deleteAnak(id);
  }
}

function closeConfirmDeleteModal() {
  pendingDeleteAnakId = null;
  const modal = document.getElementById('modal-confirm-delete');
  if (modal) {
    modal.classList.remove('open');
  }
}

async function confirmDeleteAnakAction() {
  if (!pendingDeleteAnakId) return;
  const targetId = pendingDeleteAnakId;
  const item = cachedData.anak.find((a) => Number(a.id) === targetId);
  const btn = document.getElementById('btn-confirm-delete-anak');

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menghapus...';
  }

  try {
    await apiRequest('anak_delete', 'POST', { id: targetId });
    await loadDashboardDataFromPhp();
    closeConfirmDeleteModal();

    const inputSection = document.getElementById('admin-input-anak');
    if (inputSection && inputSection.classList.contains('active')) {
      openAdminModule('admin-beranda');
    }

    showToast(`Data "${item ? item.nama : 'anak asuh'}" berhasil dihapus dari database.`);
  } catch (err) {
    showToast(err.message || 'Gagal menghapus data anak asuh.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Ya, Hapus Data';
    }
  }
}

// ============================================================================
// 5. MODUL REKAM JEJAK PERKEMBANGAN & INPUT JEJAK
// ============================================================================
function populateAnakSelectors() {
  const selView = document.getElementById('jejak-select-anak');
  const selInput = document.getElementById('jejak-input-anak-id');

  const optionsHtml = cachedData.anak
    .map((a) => `<option value="${a.id}">${escapeHtml(a.nama)} (${escapeHtml(a.no_induk)})</option>`)
    .join('');

  const prevViewVal = selView?.value;
  const prevInputVal = selInput?.value;

  if (selView) {
    selView.innerHTML = optionsHtml || '<option value="">Belum ada anak asuh</option>';
    if (prevViewVal && cachedData.anak.some((a) => String(a.id) === prevViewVal)) {
      selView.value = prevViewVal;
    }
  }

  if (selInput) {
    selInput.innerHTML = optionsHtml || '<option value="">Belum ada anak asuh</option>';
    if (prevInputVal && cachedData.anak.some((a) => String(a.id) === prevInputVal)) {
      selInput.value = prevInputVal;
    }
  }
}

function renderJejakDetailForSelected() {
  const sel = document.getElementById('jejak-select-anak');
  const selectedId = Number(sel?.value);
  const childRecords = cachedData.jejak.filter((j) => Number(j.anak_id) === selectedId);
  const latest = childRecords[0];

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val || '-';
  };

  if (!latest) {
    setText('jejak-status-gizi', 'Belum Ada Data');
    setText('jejak-view-tb', '-');
    setText('jejak-view-bb', '-');
    setText('jejak-view-imt', '-');
    setText('jejak-view-tanggal', 'Belum ada pemeriksaan');
    setText('jejak-view-goldar', '-');
    setText('jejak-view-tensi', 'Tensi: -');
    setText('jejak-view-alergi', '-');
    setText('jejak-view-hb', 'Hb: -');
    setText('jejak-view-gigi', '-');
    setText('jejak-view-suhu', 'Suhu: -');
    setText('jejak-view-visus', '-');
    setText('jejak-view-petugas', '-');
    setText('jejak-view-intervensi', 'Belum ada catatan pemeriksaan medis untuk anak ini. Klik "+ Catat Rekam Baru" untuk menambahkan.');
    setText('jejak-view-kat-bimbingan', 'Bimbingan Asrama');
    setText('jejak-view-konselor', '-');
    setText('jejak-view-perilaku', 'Belum ada catatan bimbingan perilaku.');
    setText('jejak-view-adab', '-');
    setText('jejak-view-kamar', 'Belum ada evaluasi kebersihan kamar.');
    setText('jejak-view-peringkat', '-');
    setText('jejak-view-nilai', '-');
    setText('jejak-view-prestasi', 'Belum ada catatan prestasi');
    setText('jejak-view-delegasi', '-');
    setText('jejak-view-tahfidz', '-');
    const tl = document.getElementById('jejak-timeline-list');
    if (tl) tl.innerHTML = '<p style="font-size:13px;color:#8b716e;">Belum ada riwayat catatan berkala untuk anak ini.</p>';
    return;
  }

  setText('jejak-status-gizi', latest.status_gizi);
  setText('jejak-view-tb', `${latest.tb} cm`);
  setText('jejak-view-bb', `${latest.bb} kg`);
  setText('jejak-view-imt', `${latest.imt} kg/m²`);
  setText('jejak-view-tanggal', formatDateIndo(latest.tanggal));
  setText('jejak-view-goldar', latest.goldar);
  setText('jejak-view-tensi', `Tensi: ${latest.tensi}`);
  setText('jejak-view-alergi', latest.alergi);
  setText('jejak-view-hb', `Hb: ${latest.hb}`);
  setText('jejak-view-gigi', latest.gigi);
  setText('jejak-view-suhu', `Suhu: ${latest.suhu}`);
  setText('jejak-view-visus', latest.visus);
  setText('jejak-view-petugas', `Petugas: ${latest.petugas}`);
  setText('jejak-view-intervensi', latest.intervensi);
  setText('jejak-view-kat-bimbingan', latest.kategori_bimbingan);
  setText('jejak-view-konselor', latest.konselor);
  setText('jejak-view-perilaku', latest.catatan_perilaku);
  setText('jejak-view-adab', latest.indikator_adab);
  setText('jejak-view-kamar', latest.evaluasi_kamar);
  setText('jejak-view-peringkat', `${latest.peringkat} / ${latest.jumlah_siswa}`);
  setText('jejak-view-nilai', `${latest.nilai_rata} (${latest.semester})`);
  setText('jejak-view-prestasi', latest.prestasi || 'Aktif Mengikuti Pembelajaran');
  setText('jejak-view-delegasi', latest.delegasi || '-');
  setText('jejak-view-tahfidz', latest.tahfidz);

  const timelineEl = document.getElementById('jejak-timeline-list');
  if (timelineEl) {
    timelineEl.innerHTML = childRecords.map((rec) => `
      <div class="timeline-item">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="timeline-badge">${escapeHtml(rec.kategori_bimbingan)}</span>
          <small style="font-size:11px;color:#5a413d;">${escapeHtml(formatDateIndo(rec.tanggal))}</small>
        </div>
        <strong style="display:block;font-size:14px;color:#3d060a;margin-top:4px;">
          TB ${escapeHtml(rec.tb)} cm / BB ${escapeHtml(rec.bb)} kg • Nilai ${escapeHtml(rec.nilai_rata)}
        </strong>
        <p style="font-size:13px;color:#5a413d;margin-top:4px;">${escapeHtml(rec.catatan_perilaku)}</p>
      </div>
    `).join('');
  }
}

function prepareInputJejak() {
  const currentAnakId = document.getElementById('jejak-select-anak')?.value;
  if (currentAnakId && document.getElementById('jejak-input-anak-id')) {
    document.getElementById('jejak-input-anak-id').value = currentAnakId;
  }
  hitungIMT();
  openAdminModule('admin-input-jejak');
}

function hitungIMT() {
  const tbCm = parseFloat(document.getElementById('jejak-tb')?.value || '0');
  const bbKg = parseFloat(document.getElementById('jejak-bb')?.value || '0');
  const elHasil = document.getElementById('hasil-imt');
  if (!elHasil || tbCm <= 0 || bbKg <= 0) return;

  const tbM = tbCm / 100;
  const imt = (bbKg / (tbM * tbM)).toFixed(1);
  elHasil.textContent = `${imt} kg/m²`;
}

async function submitInputJejak() {
  if (!document.getElementById('jejak-validasi').checked) {
    showToast('Harap centang validasi catatan pemeriksaan terlebih dahulu.');
    return;
  }

  const anakId = Number(document.getElementById('jejak-input-anak-id')?.value);
  if (!anakId) {
    showToast('Pilih anak asuh terlebih dahulu.');
    return;
  }

  try {
    await apiRequest('jejak_save', 'POST', {
      anakId,
      tanggal: document.getElementById('jejak-tgl').value || new Date().toISOString().slice(0, 10),
      petugas: document.getElementById('jejak-petugas').value.trim() || 'Kader Kesehatan',
      tb: Number(document.getElementById('jejak-tb').value),
      bb: Number(document.getElementById('jejak-bb').value),
      statusGizi: document.getElementById('jejak-gizi').value,
      goldar: document.getElementById('medis-goldar').value,
      tensi: document.getElementById('medis-tensi').value.trim(),
      hb: document.getElementById('medis-hb').value.trim(),
      suhu: document.getElementById('medis-suhu').value.trim(),
      gigi: document.getElementById('medis-gigi').value,
      visus: document.getElementById('medis-visus').value.trim(),
      alergi: document.getElementById('medis-alergi').value.trim() || 'Tidak ada',
      intervensi: document.getElementById('medis-intervensi').value.trim() || '-',
      peringkat: Number(document.getElementById('akad-peringkat').value) || 1,
      jumlahSiswa: Number(document.getElementById('akad-jumlah-siswa').value) || 30,
      nilaiRata: Number(document.getElementById('akad-nilai').value) || 80,
      semester: document.getElementById('akad-semester').value,
      tahfidz: document.getElementById('akad-tahfidz').value.trim(),
      prestasi: document.getElementById('akad-prestasi').value.trim(),
      delegasi: document.getElementById('akad-delegasi').value.trim(),
      kategoriBimbingan: document.getElementById('psiko-kategori').value,
      indikatorAdab: document.getElementById('psiko-adab').value,
      konselor: document.getElementById('psiko-konselor').value.trim(),
      catatanPerilaku: document.getElementById('psiko-catatan').value.trim(),
      evaluasiKamar: document.getElementById('psiko-kamar').value.trim(),
    });

    await loadDashboardDataFromPhp();
    document.getElementById('jejak-select-anak').value = String(anakId);
    renderJejakDetailForSelected();
    showToast('Rekam jejak anak berhasil disimpan ke database PHP!');
    openAdminModule('admin-jejak');
  } catch (err) {
    showToast(err.message);
  }
}

// ============================================================================
// 6. MODUL MANAJEMEN ALUMNI
// ============================================================================
function filterAlumniStatus(status, btnEl) {
  activeAlumniFilter = status;
  if (btnEl) {
    btnEl.parentElement.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  renderAlumniTable();
}

function renderAlumniTable() {
  const list = cachedData.alumni;
  document.getElementById('count-alumni-all').textContent = list.length;
  document.getElementById('count-alumni-kerja').textContent = list.filter((a) => a.kategori_status === 'KERJA').length;
  document.getElementById('count-alumni-kuliah').textContent = list.filter((a) => a.kategori_status === 'KULIAH').length;
  document.getElementById('count-alumni-usaha').textContent = list.filter((a) => a.kategori_status === 'USAHA').length;

  const search = (document.getElementById('admin-global-search')?.value || '').trim().toLowerCase();
  const filtered = list.filter((al) => {
    const matchCat = activeAlumniFilter === 'ALL' || al.kategori_status === activeAlumniFilter;
    const hay = `${al.no_alumni} ${al.tahun_lulus} ${al.nama} ${al.asal_sekolah} ${al.institusi} ${al.jabatan}`.toLowerCase();
    const matchSearch = !search || hay.includes(search);
    return matchCat && matchSearch;
  });

  const tbody = document.getElementById('tbody-alumni');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#8b716e;padding:28px;">Belum ada data alumni yang sesuai.</td></tr>`;
  } else {
    tbody.innerHTML = filtered.map((al) => `
      <tr>
        <td>
          <strong class="induk-code">${escapeHtml(al.no_alumni)}</strong><br />
          <span style="font-size:11px;color:#8b716e;">Lulusan ${escapeHtml(al.tahun_lulus)}</span>
        </td>
        <td>
          <strong>${escapeHtml(al.nama)}</strong><br />
          <span style="font-size:11px;font-weight:700;color:#8b716e;">${escapeHtml(al.asal_sekolah)}</span>
        </td>
        <td>
          <span class="status-pill-green">${escapeHtml(al.status_label)}</span>
        </td>
        <td>
          <strong>${escapeHtml(al.institusi)}</strong><br />
          <span style="font-size:12px;color:#8b716e;">${escapeHtml(al.cabang || '-')}</span>
        </td>
        <td>
          <strong>${escapeHtml(al.jabatan)}</strong><br />
          <span style="font-size:12px;color:#58413f;">${escapeHtml(al.bidang || '-')}</span>
        </td>
        <td>
          <div class="table-action-group">
            <button type="button" class="btn-table-action" onclick="editAlumni(${al.id})">Edit</button>
            <button type="button" class="btn-table-action danger" onclick="deleteAlumni(${al.id})">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  document.getElementById('footer-info-alumni').textContent =
    `Menampilkan ${filtered.length} dari ${list.length} total alumni terdaftar`;
}

function prepareAlumniForm() {
  document.getElementById('alumni-edit-id').value = '';
  document.getElementById('alumni-nama').value = '';
  document.getElementById('alumni-no').value = `AL-2026-${String(cachedData.alumni.length + 1).padStart(3, '0')}`;
  document.getElementById('alumni-tahun').value = '2026';
  document.getElementById('alumni-sekolah').value = '';
  document.getElementById('alumni-kategori').value = 'KERJA';
  document.getElementById('alumni-institusi').value = '';
  document.getElementById('alumni-cabang').value = '';
  document.getElementById('alumni-bidang').value = '';
  document.getElementById('alumni-jabatan').value = '';
  document.getElementById('alumni-form-breadcrumb').textContent = 'Input Data Alumni';
  document.getElementById('alumni-form-title').textContent = 'Formulir Tracer Study & Data Alumni';
  openAdminModule('admin-input-alumni');
}

function editAlumni(id) {
  const al = cachedData.alumni.find((item) => Number(item.id) === Number(id));
  if (!al) return;
  document.getElementById('alumni-edit-id').value = al.id;
  document.getElementById('alumni-nama').value = al.nama;
  document.getElementById('alumni-no').value = al.no_alumni;
  document.getElementById('alumni-tahun').value = String(al.tahun_lulus);
  document.getElementById('alumni-sekolah').value = al.asal_sekolah;
  document.getElementById('alumni-kategori').value = al.kategori_status;
  document.getElementById('alumni-institusi').value = al.institusi;
  document.getElementById('alumni-cabang').value = al.cabang || '';
  document.getElementById('alumni-bidang').value = al.bidang || '';
  document.getElementById('alumni-jabatan').value = al.jabatan;
  document.getElementById('alumni-form-breadcrumb').textContent = `Edit Alumni (${al.no_alumni})`;
  document.getElementById('alumni-form-title').textContent = `Edit Data Alumni: ${al.nama}`;
  openAdminModule('admin-input-alumni');
}

async function submitAlumniForm() {
  if (!document.getElementById('alumni-validasi').checked) {
    showToast('Harap centang kotak validasi data alumni.');
    return;
  }

  const id = document.getElementById('alumni-edit-id').value;
  const nama = document.getElementById('alumni-nama').value.trim();
  const noAlumni = document.getElementById('alumni-no').value.trim();
  const tahunLulus = Number(document.getElementById('alumni-tahun').value);
  const asalSekolah = document.getElementById('alumni-sekolah').value.trim();
  const kategoriStatus = document.getElementById('alumni-kategori').value;
  const institusi = document.getElementById('alumni-institusi').value.trim();
  const cabang = document.getElementById('alumni-cabang').value.trim();
  const bidang = document.getElementById('alumni-bidang').value.trim();
  const jabatan = document.getElementById('alumni-jabatan').value.trim();

  if (!nama || !noAlumni || !institusi || !jabatan) {
    showToast('Mohon lengkapi seluruh kolom wajib data alumni.');
    return;
  }

  try {
    await apiRequest('alumni_save', 'POST', {
      id: id ? Number(id) : 0,
      noAlumni,
      tahunLulus,
      nama,
      asalSekolah: asalSekolah || 'Alumni Panti Asuhan Maranatha',
      kategoriStatus,
      institusi,
      cabang: cabang || 'Surabaya',
      bidang: bidang || '-',
      jabatan,
    });
    await loadDashboardDataFromPhp();
    showToast(id ? `Data alumni "${nama}" diperbarui!` : `Data alumni "${nama}" disimpan ke database PHP!`);
    openAdminModule('admin-alumni');
  } catch (err) {
    showToast(err.message);
  }
}

async function deleteAlumni(id) {
  const al = cachedData.alumni.find((item) => Number(item.id) === Number(id));
  if (!al) return;
  if (!confirm(`Hapus data alumni "${al.nama}"?`)) return;

  try {
    await apiRequest('alumni_delete', 'POST', { id: Number(id) });
    await loadDashboardDataFromPhp();
    showToast(`Data alumni "${al.nama}" dihapus.`);
  } catch (err) {
    showToast(err.message);
  }
}

// ============================================================================
// 7. MODUL MANAJEMEN DONASI & KWITANSI (ICON CENTANG HEMAT RUANG & KUITANSI RAPI)
// ============================================================================
const SVG_CHECK_ICON = `
  <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M16.25 5.625L8.125 13.75L4.375 10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

const SVG_PENDING_ICON = `
  <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="6.5" stroke="currentColor" stroke-width="1.8"/>
    <path d="M10 6.5V10L12.5 11.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

function renderDonasiMetricsAndTable() {
  const totalPengeluaran = cachedData.pengeluaran.reduce((sum, p) => sum + (Number(p.nominal) || 0), 0);
  const totalTerverifikasi = cachedData.donasi
    .filter((d) => d.status_verifikasi === 'Terverifikasi')
    .reduce((sum, d) => sum + (Number(d.nominal) || 0), 0);
  const saldoKas = totalTerverifikasi - totalPengeluaran;

  document.getElementById('donasi-total-pengeluaran').textContent = formatRupiah(totalPengeluaran);
  document.getElementById('donasi-saldo-kas').textContent = formatRupiah(saldoKas);
  document.getElementById('donasi-total-terverifikasi-info').textContent =
    `Total penerimaan terverifikasi (${formatRupiah(totalTerverifikasi)}) dikurangi realisasi pengeluaran.`;

  renderDonasiTable();
  renderDonasiBarangTable();
  renderPengeluaranTable();
}

function renderPengeluaranTable() {
  const tbody = document.getElementById('tbody-pengeluaran-admin');
  if (!tbody) return;
  const list = cachedData.pengeluaran || [];

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#8b716e;padding:24px;">Belum ada catatan realisasi pengeluaran.</td></tr>`;
  } else {
    tbody.innerHTML = list.map((p) => `
      <tr>
        <td><strong>${escapeHtml(formatDateIndo(p.tanggal))}</strong></td>
        <td>${escapeHtml(p.keterangan)}</td>
        <td>${escapeHtml(p.petugas || '-')}</td>
        <td><strong style="color:#991b1b;">${formatRupiah(p.nominal)}</strong></td>
        <td>
          <button type="button" class="btn-table-action danger" onclick="deletePengeluaran(${p.id})">Hapus</button>
        </td>
      </tr>
    `).join('');
  }

  const footer = document.getElementById('footer-info-pengeluaran');
  if (footer) {
    footer.textContent = `Menampilkan ${list.length} catatan realisasi pengeluaran`;
  }
}

async function deletePengeluaran(id) {
  try {
    await apiRequest('pengeluaran_delete', 'POST', { id: Number(id) });
    await loadDashboardDataFromPhp();
    showToast('Catatan pengeluaran telah dihapus.');
  } catch (err) {
    showToast(err.message);
  }
}

async function confirmResetSaldoKas() {
  const btn = document.getElementById('btn-confirm-reset-saldo');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Mengosongkan...';
  }

  try {
    await apiRequest('saldo_kas_reset', 'POST', {});
    await loadDashboardDataFromPhp();
    closeModal('modal-reset-saldo');
    showToast('Seluruh data saldo kas berhasil dikosongkan menjadi Rp 0.');
  } catch (err) {
    showToast(err.message || 'Gagal mengosongkan saldo kas.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Ya, Kosongkan Saldo';
    }
  }
}

function renderDonasiBarangTable() {
  const tbody = document.getElementById('tbody-donasi-barang-admin');
  if (!tbody) return;
  const list = cachedData.donasiBarang || [];

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#8b716e;padding:24px;">Belum ada konfirmasi donasi barang.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((b) => {
    const isVerified = b.status_verifikasi === 'Terverifikasi';
    const hasEmailSent = Boolean(b.email_terkirim_at);
    return `
      <tr>
        <td class="induk-code">${escapeHtml(b.no_resi)}</td>
        <td>
          <strong>${escapeHtml(b.nama_pengirim)}</strong><br />
          <span style="font-size:11px;color:#5a413d;">${escapeHtml(b.email_pengirim || '-')}</span>
        </td>
        <td>${escapeHtml(b.jenis_barang)}</td>
        <td>${escapeHtml(b.tanggal)}</td>
        <td>
          <a href="${escapeHtml(b.foto_path)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;color:#7a1215;font-weight:700;font-size:12px;">
            <img src="${escapeHtml(b.foto_path)}" alt="Bukti" style="width:36px;height:36px;object-fit:cover;border-radius:6px;border:1px solid #ecd9dc;" />
            <span>Lihat</span>
          </a>
        </td>
        <td>
          <div class="table-action-group">
            <span
              class="verify-icon-badge ${isVerified ? 'verified' : 'pending'}"
              title="${escapeHtml(b.status_verifikasi)}"
              aria-label="${escapeHtml(b.status_verifikasi)}"
            >
              ${isVerified ? SVG_CHECK_ICON : SVG_PENDING_ICON}
            </span>
            <button type="button" class="btn-table-action" onclick="openKirimBuktiBarangModal(${b.id})">
              <span>${hasEmailSent ? 'Kirim Ulang Bukti' : 'Kirim Bukti Email'}</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

let activeKirimBarangItem = null;

function openKirimBuktiBarangModal(id) {
  const item = (cachedData.donasiBarang || []).find((b) => Number(b.id) === Number(id));
  if (!item) return;
  activeKirimBarangItem = item;

  document.getElementById('kirim-barang-id').value = item.id;
  document.getElementById('kirim-barang-info-nama').textContent = item.nama_pengirim;
  document.getElementById('kirim-barang-info-jenis').textContent = item.jenis_barang;
  document.getElementById('kirim-barang-info-resi').textContent = item.no_resi;
  document.getElementById('kirim-barang-email').value = item.email_pengirim || '';

  const fotoInput = document.getElementById('kirim-barang-foto');
  if (fotoInput) fotoInput.value = '';

  const previewWrap = document.getElementById('kirim-barang-preview-wrap');
  const previewImg = document.getElementById('kirim-barang-preview-img');
  if (item.bukti_terima_foto && previewWrap && previewImg) {
    previewImg.src = item.bukti_terima_foto;
    previewWrap.style.display = 'block';
    document.getElementById('kirim-barang-foto-hint').textContent = 'Foto bukti penerimaan sudah tersimpan. Anda dapat mengunggah foto baru jika ingin menggantinya.';
  } else if (previewWrap) {
    previewWrap.style.display = 'none';
    document.getElementById('kirim-barang-foto-hint').textContent = 'Unggah foto dokumentasi paket setelah diterima pengurus di panti (wajib).';
  }

  const mailtoBox = document.getElementById('kirim-barang-mailto-box');
  if (mailtoBox) mailtoBox.style.display = 'none';

  if (item.catatan_penerimaan) {
    document.getElementById('kirim-barang-pesan').value = item.catatan_penerimaan;
  } else {
    applyBuktiBarangTemplate('resmi');
  }

  openModal('modal-kirim-bukti-barang');
}

function applyBuktiBarangTemplate(mode) {
  const item = activeKirimBarangItem;
  if (!item) return;
  const textarea = document.getElementById('kirim-barang-pesan');
  if (!textarea) return;

  const tgl = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  if (mode === 'singkat') {
    textarea.value =
`Halo Bapak/Ibu ${item.nama_pengirim},

Paket donasi barang berupa "${item.jenis_barang}" (No. Resi: ${item.no_resi}) telah kami terima dengan baik di Panti Asuhan Maranatha pada ${tgl}.
Terlampir foto bukti penerimaan paket di panti kami. Terima kasih banyak atas dukungan dan kepeduliannya!

Salam hangat,
Pengurus Panti Asuhan Maranatha`;
  } else {
    textarea.value =
`Halo Bapak/Ibu ${item.nama_pengirim},

Terima kasih atas kebaikan hati dan kepedulian Anda kepada anak-anak di Panti Asuhan Maranatha.
Dengan ini kami mengabarkan bahwa paket donasi barang Anda:
- Jenis Barang : ${item.jenis_barang}
- No. Resi     : ${item.no_resi}
telah kami terima dengan baik di Panti Asuhan Maranatha pada ${tgl}.

Terlampir adalah foto bukti penerimaan barang di panti kami. Semoga kebaikan Anda membawa sukacita dan berkat bagi kita semua.

Salam hangat,
Pengurus Panti Asuhan Maranatha`;
  }
}

function previewKirimBuktiFoto(event) {
  const file = event.target.files?.[0];
  const wrap = document.getElementById('kirim-barang-preview-wrap');
  const img = document.getElementById('kirim-barang-preview-img');
  if (!wrap || !img) return;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    img.src = e.target.result;
    wrap.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

async function submitKirimBuktiBarang(event) {
  event.preventDefault();
  const id = Number(document.getElementById('kirim-barang-id')?.value || 0);
  const emailTujuan = document.getElementById('kirim-barang-email')?.value.trim() || '';
  const pesanTemplate = document.getElementById('kirim-barang-pesan')?.value.trim() || '';
  const fotoInput = document.getElementById('kirim-barang-foto');
  const btn = document.getElementById('btn-submit-kirim-bukti');

  const hasExistingPhoto = Boolean(activeKirimBarangItem?.bukti_terima_foto);
  if (!fotoInput?.files?.length && !hasExistingPhoto) {
    showToast('Silakan unggah foto bukti barang sudah diterima terlebih dahulu.');
    return;
  }

  const formData = new FormData();
  formData.append('id', String(id));
  formData.append('emailTujuan', emailTujuan);
  formData.append('pesanTemplate', pesanTemplate);
  if (fotoInput?.files?.length) {
    formData.append('foto', fotoInput.files[0]);
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Mengirim...';
  }

  try {
    const res = await apiUploadFile('donasi_barang_send_receipt', formData);
    await loadDashboardDataFromPhp();

    if (res.mailSent) {
      closeModal('modal-kirim-bukti-barang');
      showToast(`Bukti penerimaan barang berhasil dikirim ke ${emailTujuan}!`);
    } else {
      const mailtoBox = document.getElementById('kirim-barang-mailto-box');
      const mailtoLink = document.getElementById('kirim-barang-mailto-link');
      if (mailtoBox && mailtoLink) {
        const subject = encodeURIComponent(res.subject || 'Bukti Penerimaan Donasi Barang - Panti Asuhan Maranatha');
        const body = encodeURIComponent(pesanTemplate);
        mailtoLink.href = `mailto:${encodeURIComponent(emailTujuan)}?subject=${subject}&body=${body}`;
        mailtoBox.style.display = 'block';
      }
      showToast('Foto bukti & status tersimpan! Klik "Buka Draft di Aplikasi Email" jika SMTP lokal belum aktif.');
    }
  } catch (err) {
    showToast(err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Kirim Bukti ke Email';
    }
  }
}

async function verifyDonasiBarang(id) {
  try {
    await apiRequest('donasi_barang_verify', 'POST', { id: Number(id) });
    await loadDashboardDataFromPhp();
    showToast('Penerimaan donasi barang berhasil diverifikasi.');
  } catch (err) {
    showToast(err.message);
  }
}

function renderDonasiTable() {
  const tbody = document.getElementById('tbody-donasi-admin');
  if (!tbody) return;

  const akadFilter = document.getElementById('filter-donasi-akad')?.value || 'ALL';
  const search = (document.getElementById('admin-global-search')?.value || '').trim().toLowerCase();

  const filtered = cachedData.donasi.filter((d) => {
    const matchAkad = akadFilter === 'ALL' || d.akad === akadFilter;
    const hay = `${d.no_resi} ${d.nama_donatur} ${d.akad} ${d.kanal} ${d.status_verifikasi}`.toLowerCase();
    const matchSearch = !search || hay.includes(search);
    return matchAkad && matchSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / DONASI_PAGE_SIZE));
  if (currentDonasiPage > totalPages) currentDonasiPage = totalPages;
  const startIdx = (currentDonasiPage - 1) * DONASI_PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + DONASI_PAGE_SIZE);

  if (pageItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#8b716e;padding:28px;">Belum ada data transaksi donasi.</td></tr>`;
  } else {
    tbody.innerHTML = pageItems.map((d) => {
      const isVerified = d.status_verifikasi === 'Terverifikasi';
      return `
        <tr>
          <td class="induk-code">${escapeHtml(d.no_resi)}</td>
          <td>
            <strong>${escapeHtml(d.nama_donatur)}</strong><br />
            <span style="font-size:11px;color:#5a413d;">${escapeHtml(d.akad)}</span>
          </td>
          <td>
            ${escapeHtml(d.tanggal)}<br />
            <span style="font-size:11px;color:#5a413d;">${escapeHtml(d.waktu)}</span>
          </td>
          <td><strong>${formatRupiah(d.nominal)}</strong></td>
          <td><span>${escapeHtml(d.kanal)}</span></td>
          <td>
            <span
              class="verify-icon-badge ${isVerified ? 'verified' : 'pending'}"
              title="${escapeHtml(d.status_verifikasi)}"
              aria-label="${escapeHtml(d.status_verifikasi)}"
            >
              ${isVerified ? SVG_CHECK_ICON : SVG_PENDING_ICON}
            </span>
          </td>
          <td>
            <div class="table-action-group">
              ${!isVerified ? `
                <button type="button" class="btn-table-action verify" title="Verifikasi Donasi Ini" onclick="verifyDonation(${d.id})">
                  ${SVG_CHECK_ICON}
                </button>
              ` : ''}
              <button type="button" class="btn-table-action" title="Lihat & Cetak Kuitansi" onclick="openKuitansiModal(${d.id})">
                <img src="assets/ecc95.svg" width="12" height="12" alt="" />
                <span>Kuitansi</span>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  document.getElementById('footer-info-donasi').textContent =
    `Menampilkan ${pageItems.length} dari ${filtered.length} transaksi donasi tercatat`;

  const pagBar = document.getElementById('donasi-pagination-bar');
  if (pagBar) {
    let html = `<button type="button" onclick="changeDonasiPage(${currentDonasiPage - 1})" style="background:#fff0ef;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;${currentDonasiPage === 1 ? 'opacity:0.45;' : ''}">Sebelumnya</button>`;
    for (let p = 1; p <= totalPages; p++) {
      html += `<button type="button" onclick="changeDonasiPage(${p})" style="background:${p === currentDonasiPage ? '#630001' : '#fff0ef'};color:${p === currentDonasiPage ? '#fff' : '#3d060a'};padding:6px 11px;border-radius:6px;font-size:11px;font-weight:700;">${p}</button>`;
    }
    html += `<button type="button" onclick="changeDonasiPage(${currentDonasiPage + 1})" style="background:#fff0ef;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;${currentDonasiPage === totalPages ? 'opacity:0.45;' : ''}">Selanjutnya</button>`;
    pagBar.innerHTML = html;
  }
}

function changeDonasiPage(p) {
  if (p < 1) return;
  currentDonasiPage = p;
  renderDonasiTable();
}

async function verifyDonation(id) {
  try {
    await apiRequest('donasi_verify', 'POST', { id: Number(id) });
    await loadDashboardDataFromPhp();
    showToast('Donasi berhasil diverifikasi!');
  } catch (err) {
    showToast(err.message);
  }
}

async function submitDonasiManual(event) {
  event.preventDefault();
  const namaDonatur = document.getElementById('manual-donatur').value.trim();
  const akad = document.getElementById('manual-akad').value;
  const kanal = document.getElementById('manual-kanal').value;
  const nominal = Number(document.getElementById('manual-nominal').value) || 0;
  const pesan = document.getElementById('manual-pesan').value.trim() || '-';

  try {
    const res = await apiRequest('donasi_save_manual', 'POST', {
      namaDonatur,
      akad,
      kanal,
      nominal,
      pesan,
    });
    event.target.reset();
    closeModal('modal-donasi-manual');
    await loadDashboardDataFromPhp();
    showToast(`Donasi manual ${res.noResi} berhasil dicatat!`);
  } catch (err) {
    showToast(err.message);
  }
}

async function submitPengeluaran(event) {
  event.preventDefault();
  const keterangan = document.getElementById('keluar-ket').value.trim();
  const nominal = Number(document.getElementById('keluar-nominal').value) || 0;
  const tanggal = document.getElementById('keluar-tgl').value;

  try {
    await apiRequest('pengeluaran_save', 'POST', { keterangan, nominal, tanggal });
    event.target.reset();
    closeModal('modal-pengeluaran');
    await loadDashboardDataFromPhp();
    showToast('Realisasi pengeluaran berhasil dicatat!');
  } catch (err) {
    showToast(err.message);
  }
}

function openKuitansiModal(id) {
  const d = cachedData.donasi.find((item) => Number(item.id) === Number(id));
  if (!d) return;

  const isVerified = d.status_verifikasi === 'Terverifikasi';
  const petugasName = currentUserSession ? currentUserSession.fullName : 'Bendahara Yayasan';
  const body = document.getElementById('kuitansi-body');

  body.innerHTML = `
    <div class="kuitansi-paper">
      <div class="kuitansi-kop">
        <div class="kuitansi-kop-brand">
          <div class="kuitansi-kop-logo">MA</div>
          <div>
            <div class="kuitansi-kop-title">YAYASAN PANTI ASUHAN MARANATHA</div>
            <div class="kuitansi-kop-sub">
              Jl. Pancasila No.19, Kawedanan, Kecamatan Kawedanan, Kabupaten Magetan, Jawa Timur 63382<br />
              Telp: +62 351 439320
            </div>
          </div>
        </div>
        <span class="kuitansi-stamp ${isVerified ? 'verified' : 'pending'}">
          ${escapeHtml(d.status_verifikasi)}
        </span>
      </div>

      <div class="kuitansi-doc-heading">
        <h4>KUITANSI PENERIMAAN DONASI RESMI</h4>
        <span>Nomor: ${escapeHtml(d.no_resi)}</span>
      </div>

      <table class="kuitansi-table">
        <tr>
          <td>Telah Diterima Dari</td>
          <td><strong>${escapeHtml(d.nama_donatur)}</strong></td>
        </tr>
        <tr>
          <td>Program / Akad Donasi</td>
          <td>${escapeHtml(d.akad)}</td>
        </tr>
        <tr>
          <td>Kanal Penerimaan</td>
          <td>${escapeHtml(d.kanal)}</td>
        </tr>
        <tr>
          <td>Tanggal &amp; Waktu Transaksi</td>
          <td>${escapeHtml(d.tanggal)} • ${escapeHtml(d.waktu)}</td>
        </tr>
        <tr>
          <td>Keterangan / Doa Donatur</td>
          <td>${escapeHtml(d.pesan || '-')}</td>
        </tr>
      </table>

      <div class="kuitansi-amount-box">
        <small>Jumlah Donasi Diterima</small>
        <strong>${formatRupiah(d.nominal)}</strong>
        <em>Terbilang: ${escapeHtml(terbilangAngka(d.nominal))}</em>
      </div>

      <div class="kuitansi-footer-sign">
        <div class="kuitansi-sign-note">
          Kuitansi ini diterbitkan secara resmi oleh Sistem Informasi Manajemen (SIM) Panti Asuhan Maranatha sebagai bukti sah penerimaan amanah donasi.
        </div>
        <div class="kuitansi-sign-box">
          <div>Surabaya, ${escapeHtml(d.tanggal)}</div>
          <div style="font-weight:700;margin-top:2px;">Pengurus / Bendahara</div>
          <div class="kuitansi-sign-space"></div>
          <strong>${escapeHtml(petugasName)}</strong>
        </div>
      </div>
    </div>
  `;
  openModal('modal-kuitansi');
}

function exportDonasiCsv() {
  window.location.href = 'api.php?action=donasi_export_csv';
  showToast('Mengunduh laporan donasi (.CSV) dari database PHP...');
}

// ============================================================================
// 8. PENCARIAN GLOBAL & MANAJEMEN AKUN MODAL
// ============================================================================
function filterAdminTables() {
  renderBukuIndukTable();
  renderAlumniTable();
  renderDonasiTable();
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function renderAkunListModal() {
  const container = document.getElementById('modal-akun-list');
  if (!container) return;
  container.innerHTML = cachedData.users.map((u) => `
    <div class="account-chip-item">
      <div>
        <strong>${escapeHtml(u.full_name)}</strong> (${escapeHtml(u.role_title)})<br />
        <span>Username: <code>${escapeHtml(u.username)}</code> • Email: ${escapeHtml(u.email)}</span>
      </div>
      <span class="status-pill-green">${escapeHtml(u.status || 'Aktif')}</span>
    </div>
  `).join('');
}

async function submitTambahAkunAdmin(event) {
  event.preventDefault();
  const fullName = document.getElementById('adm-reg-name').value;
  const roleTitle = document.getElementById('adm-reg-role').value;
  const username = document.getElementById('adm-reg-user').value;
  const email = document.getElementById('adm-reg-email').value;
  const password = document.getElementById('adm-reg-pass').value;

  try {
    await apiRequest('user_create', 'POST', { fullName, roleTitle, username, email, password });
    event.target.reset();
    await loadDashboardDataFromPhp();
    showToast(`Akun baru "${username}" berhasil ditambahkan ke database PHP!`);
  } catch (err) {
    showToast(err.message);
  }
}

// ============================================================================
// 9. MODUL BERITA & GALERI FOTO HOMEPAGE
// ============================================================================
function renderHomeBeritaAndGaleri() {
  const newsContainer = document.getElementById('home-news-list');
  if (newsContainer) {
    const list = cachedData.berita || [];
    if (list.length === 0) {
      newsContainer.innerHTML = `
        <div class="home-news-card">
          <div>
            <span class="section-eyebrow" style="color:#967232;">KEGIATAN PANTI</span>
            <h3 style="margin-top:10px;">Pembinaan Pendidikan &amp; Kesehatan Anak Asuh</h3>
            <p>Belum ada berita tambahan yang dipublikasikan oleh pengurus.</p>
          </div>
        </div>
      `;
    } else {
      newsContainer.innerHTML = list.map((b) => `
        <article class="home-news-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
              <span class="section-eyebrow" style="color:#967232;">${escapeHtml(b.kategori)}</span>
              <span style="font-size:12px;color:#8b716e;font-weight:700;">${escapeHtml(b.tanggal)}</span>
            </div>
            <h3 style="margin-top:10px;">${escapeHtml(b.judul)}</h3>
            ${b.foto_path ? `<img src="${escapeHtml(b.foto_path)}" alt="${escapeHtml(b.judul)}" class="home-news-photo" />` : ''}
            <p>${escapeHtml(b.ringkasan)}</p>
          </div>
        </article>
      `).join('');
    }
  }

  const gallerySection = document.getElementById('home-gallery-section');
  const galleryGrid = document.getElementById('home-gallery-grid');
  if (galleryGrid && gallerySection) {
    const photos = cachedData.galeri || [];
    if (photos.length === 0) {
      galleryGrid.innerHTML = `<p style="color:#8b716e;font-size:13px;grid-column:1/-1;">Belum ada foto kegiatan yang diunggah. Pengurus dapat menambahkan foto melalui Portal SIM → Berita &amp; Galeri Foto.</p>`;
    } else {
      galleryGrid.innerHTML = photos.map((p) => `
        <div class="home-gallery-card">
          <img src="${escapeHtml(p.image_path)}" alt="${escapeHtml(p.judul)}" loading="lazy" />
          <div class="home-gallery-caption">
            <small>${escapeHtml(p.kategori)}</small>
            <strong>${escapeHtml(p.judul)}</strong>
          </div>
        </div>
      `).join('');
    }
  }
}

function renderAdminKonten() {
  const galeriCountEl = document.getElementById('admin-galeri-count');
  const galeriGrid = document.getElementById('admin-galeri-grid');
  const fotoSelect = document.getElementById('berita-foto-select');
  const photos = cachedData.galeri || [];

  if (galeriCountEl) galeriCountEl.textContent = String(photos.length);
  if (galeriGrid) {
    if (photos.length === 0) {
      galeriGrid.innerHTML = `<p style="font-size:12px;color:#8b716e;grid-column:1/-1;">Belum ada foto yang diunggah.</p>`;
    } else {
      galeriGrid.innerHTML = photos.map((p) => `
        <div class="admin-gallery-item">
          <img src="${escapeHtml(p.image_path)}" alt="${escapeHtml(p.judul)}" />
          <div class="admin-gallery-meta">
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:700;color:#967232;text-transform:uppercase;">${escapeHtml(p.kategori)}</div>
              <div style="font-size:12px;font-weight:700;color:#1f1a1c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.judul)}</div>
            </div>
            <button type="button" class="btn-table-action danger" onclick="deleteFoto(${p.id})">Hapus</button>
          </div>
        </div>
      `).join('');
    }
  }

  if (fotoSelect) {
    const prevVal = fotoSelect.value;
    fotoSelect.innerHTML = `<option value="">Tanpa Foto Lampiran</option>` +
      photos.map((p) => `<option value="${escapeHtml(p.image_path)}">${escapeHtml(p.judul)} (${escapeHtml(p.kategori)})</option>`).join('');
    if (prevVal && photos.some((p) => p.image_path === prevVal)) {
      fotoSelect.value = prevVal;
    }
  }

  const beritaCountEl = document.getElementById('admin-berita-count');
  const beritaListEl = document.getElementById('admin-berita-list');
  const news = cachedData.berita || [];
  if (beritaCountEl) beritaCountEl.textContent = String(news.length);
  if (beritaListEl) {
    if (news.length === 0) {
      beritaListEl.innerHTML = `<p style="font-size:12px;color:#8b716e;">Belum ada berita yang ditambahkan.</p>`;
    } else {
      beritaListEl.innerHTML = news.map((b) => `
        <div class="admin-berita-item">
          <div style="flex:1;min-width:0;">
            <div style="font-size:10px;font-weight:700;color:#967232;">${escapeHtml(b.kategori)} • ${escapeHtml(b.tanggal)}</div>
            <strong style="display:block;font-size:13px;color:#1f1a1c;margin:2px 0 4px;">${escapeHtml(b.judul)}</strong>
            <p style="font-size:12px;color:#58413f;line-height:17px;">${escapeHtml(b.ringkasan.slice(0, 120))}${b.ringkasan.length > 120 ? '...' : ''}</p>
          </div>
          <div class="table-action-group">
            <button type="button" class="btn-table-action" onclick="editBerita(${b.id})">Edit</button>
            <button type="button" class="btn-table-action danger" onclick="deleteBerita(${b.id})">Hapus</button>
          </div>
        </div>
      `).join('');
    }
  }
}

function previewSelectedFoto(event) {
  const file = event.target.files?.[0];
  const wrap = document.getElementById('foto-preview-wrap');
  const img = document.getElementById('foto-preview-img');
  if (!wrap || !img) return;
  if (!file) {
    wrap.style.display = 'none';
    img.src = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    img.src = e.target.result;
    wrap.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

async function submitFotoUpload(event) {
  event.preventDefault();
  const fileInput = document.getElementById('foto-file');
  const judul = document.getElementById('foto-judul').value.trim();
  const kategori = document.getElementById('foto-kategori').value;
  const btn = document.getElementById('btn-upload-foto');

  if (!fileInput?.files?.length) {
    showToast('Silakan pilih file foto terlebih dahulu.');
    return;
  }

  const formData = new FormData();
  formData.append('foto', fileInput.files[0]);
  formData.append('judul', judul || 'Dokumentasi Kegiatan Panti');
  formData.append('kategori', kategori);

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Mengunggah...';
  }

  try {
    await apiUploadFile('foto_upload', formData);
    event.target.reset();
    const wrap = document.getElementById('foto-preview-wrap');
    if (wrap) wrap.style.display = 'none';
    await loadDashboardDataFromPhp();
    showToast('Foto berhasil diunggah dan ditampilkan di Homepage!');
  } catch (err) {
    showToast(err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '+ Upload Foto ke Homepage';
    }
  }
}

async function deleteFoto(id) {
  try {
    await apiRequest('foto_delete', 'POST', { id: Number(id) });
    await loadDashboardDataFromPhp();
    showToast('Foto telah dihapus dari galeri homepage.');
  } catch (err) {
    showToast(err.message);
  }
}

function editBerita(id) {
  const item = (cachedData.berita || []).find((b) => Number(b.id) === Number(id));
  if (!item) return;
  document.getElementById('berita-edit-id').value = item.id;
  document.getElementById('berita-kategori').value = item.kategori;
  document.getElementById('berita-tanggal').value = item.tanggal;
  document.getElementById('berita-judul').value = item.judul;
  document.getElementById('berita-ringkasan').value = item.ringkasan;
  document.getElementById('berita-foto-select').value = item.foto_path || '';
  document.getElementById('berita-form-title').textContent = 'Edit Berita Homepage';
}

function resetBeritaForm() {
  document.getElementById('berita-edit-id').value = '';
  document.getElementById('berita-judul').value = '';
  document.getElementById('berita-ringkasan').value = '';
  document.getElementById('berita-foto-select').value = '';
  document.getElementById('berita-form-title').textContent = 'Tambah Berita Homepage';
}

async function submitBeritaForm(event) {
  event.preventDefault();
  const id = Number(document.getElementById('berita-edit-id').value || 0);
  const kategori = document.getElementById('berita-kategori').value;
  const tanggal = document.getElementById('berita-tanggal').value.trim();
  const judul = document.getElementById('berita-judul').value.trim();
  const ringkasan = document.getElementById('berita-ringkasan').value.trim();
  const fotoPath = document.getElementById('berita-foto-select').value;

  try {
    await apiRequest('berita_save', 'POST', { id, kategori, tanggal, judul, ringkasan, fotoPath });
    resetBeritaForm();
    await loadDashboardDataFromPhp();
    showToast(id ? 'Berita homepage berhasil diperbarui!' : 'Berita baru berhasil ditayangkan di homepage!');
  } catch (err) {
    showToast(err.message);
  }
}

async function deleteBerita(id) {
  try {
    await apiRequest('berita_delete', 'POST', { id: Number(id) });
    await loadDashboardDataFromPhp();
    showToast('Berita telah dihapus dari homepage.');
  } catch (err) {
    showToast(err.message);
  }
}
