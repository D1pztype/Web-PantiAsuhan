// ============================================================================
// DATABASE & AUTH ENGINE (IndexedDB + Web Crypto SHA-256)
// Panti Asuhan Al-Hasan Surabaya — Pure HTML/CSS/JS Persistent Database
// ============================================================================

const DB_NAME = 'AlHasanSimDB';
const DB_VERSION = 1;
const SESSION_KEY = 'alhasan_sim_session_v1';

const STORES = {
  USERS: 'users',
  ANAK: 'anak_asuh',
  JEJAK: 'rekam_jejak',
  ALUMNI: 'alumni',
  DONASI: 'donasi',
  PENGELUARAN: 'pengeluaran',
};

let dbInstance = null;

async function hashPassword(plainText) {
  const data = new TextEncoder().encode(plainText);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function openDatabase() {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORES.USERS)) {
        const userStore = db.createObjectStore(STORES.USERS, { keyPath: 'id', autoIncrement: true });
        userStore.createIndex('username', 'username', { unique: true });
        userStore.createIndex('email', 'email', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORES.ANAK)) {
        const anakStore = db.createObjectStore(STORES.ANAK, { keyPath: 'id', autoIncrement: true });
        anakStore.createIndex('noInduk', 'noInduk', { unique: true });
        anakStore.createIndex('jenjang', 'jenjang', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.JEJAK)) {
        const jejakStore = db.createObjectStore(STORES.JEJAK, { keyPath: 'id', autoIncrement: true });
        jejakStore.createIndex('anakId', 'anakId', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.ALUMNI)) {
        const alumniStore = db.createObjectStore(STORES.ALUMNI, { keyPath: 'id', autoIncrement: true });
        alumniStore.createIndex('kategoriStatus', 'kategoriStatus', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.DONASI)) {
        const donasiStore = db.createObjectStore(STORES.DONASI, { keyPath: 'id', autoIncrement: true });
        donasiStore.createIndex('noResi', 'noResi', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORES.PENGELUARAN)) {
        db.createObjectStore(STORES.PENGELUARAN, { keyPath: 'id', autoIncrement: true });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject(event.target.error);
    };
  });
}

function getAllRecords(storeName) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  }));
}

function getRecordById(storeName, id) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(Number(id));
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  }));
}

function addRecord(storeName, record) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.add(record);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function putRecord(storeName, record) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(record);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function deleteRecord(storeName, id) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(Number(id));
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  }));
}

// Seed Initial Data & Real User Accounts
async function seedDatabaseIfNeeded() {
  await openDatabase();

  const existingUsers = await getAllRecords(STORES.USERS);
  if (existingUsers.length === 0) {
    const seedUsers = [
      {
        username: 'hesikel',
        email: 'hesikel@alhasan-sby.or.id',
        passwordHash: await hashPassword('Password123!'),
        fullName: 'Hesikel',
        roleTitle: 'Ketua Pengurus',
        role: 'admin',
        status: 'Admin Aktif',
        createdAt: new Date().toISOString(),
      },
      {
        username: 'pengurus',
        email: 'pengurus@alhasan-sby.or.id',
        passwordHash: await hashPassword('pengurus123'),
        fullName: 'Ustadz Ahmad Fauzan',
        roleTitle: 'Pembina Asrama',
        role: 'pengurus',
        status: 'Pengurus Aktif',
        createdAt: new Date().toISOString(),
      },
      {
        username: 'bendahara',
        email: 'bendahara@alhasan-sby.or.id',
        passwordHash: await hashPassword('bendahara123'),
        fullName: 'Siti Aminah',
        roleTitle: 'Bendahara Keuangan',
        role: 'bendahara',
        status: 'Admin Aktif',
        createdAt: new Date().toISOString(),
      },
    ];
    for (const u of seedUsers) {
      await addRecord(STORES.USERS, u);
    }
  }

  const existingAnak = await getAllRecords(STORES.ANAK);
  let seededAnakIds = [];
  if (existingAnak.length === 0) {
    const seedAnak = [
      {
        noInduk: 'AH-2024-041',
        nama: 'Muhammad Farhan Al-Fatih',
        gender: 'Putra',
        usia: '15 Tahun',
        tingkat: 'Kelas IX - SMPN 19 Surabaya',
        jenjang: 'SMP',
        asal: 'Bangkalan, Madura',
        wali: 'Ibu Siti Fatimah',
        status: 'Mukim Aktif',
        createdAt: '2024-07-10T08:00:00Z',
      },
      {
        noInduk: 'AH-2023-018',
        nama: 'Aisyah Nur Rahmawati',
        gender: 'Putri',
        usia: '11 Tahun',
        tingkat: 'Kelas V - SDN Airlangga I Sby',
        jenjang: 'SD',
        asal: 'Surabaya, Jawa Timur',
        wali: 'Bapak H. Ridwan',
        status: 'Mukim Aktif',
        createdAt: '2023-07-12T08:00:00Z',
      },
      {
        noInduk: 'AH-2022-009',
        nama: 'Ahmad Daniyal Hakim',
        gender: 'Putra',
        usia: '17 Tahun',
        tingkat: 'Kelas XI - SMKN 5 Surabaya',
        jenjang: 'SMA',
        asal: 'Lamongan, Jawa Timur',
        wali: 'Bapak Supriyanto',
        status: 'Mukim Aktif',
        createdAt: '2022-07-15T08:00:00Z',
      },
      {
        noInduk: 'AH-2025-052',
        nama: 'Zahra Putri Maulida',
        gender: 'Putri',
        usia: '14 Tahun',
        tingkat: 'Kelas VIII - MTsN 1 Surabaya',
        jenjang: 'SMP',
        asal: 'Sidoarjo, Jawa Timur',
        wali: 'Ibu Nurul Hidayah',
        status: 'Binaan Aktif',
        createdAt: '2025-01-18T08:00:00Z',
      },
    ];
    for (const a of seedAnak) {
      const id = await addRecord(STORES.ANAK, a);
      seededAnakIds.push({ id, ...a });
    }
  } else {
    seededAnakIds = existingAnak;
  }

  const existingJejak = await getAllRecords(STORES.JEJAK);
  if (existingJejak.length === 0 && seededAnakIds.length > 0) {
    const firstChild = seededAnakIds[0];
    const secondChild = seededAnakIds[1] || firstChild;
    const seedJejak = [
      {
        anakId: firstChild.id,
        anakNama: firstChild.nama,
        noInduk: firstChild.noInduk,
        tanggal: '2026-03-14',
        petugas: 'dr. Aisyah Putri',
        tb: 164.0,
        bb: 52.5,
        imt: '19.5',
        statusGizi: 'Gizi Baik (Normal)',
        goldar: 'O+',
        tensi: '110/70 mmHg',
        hb: '13.5 g/dL',
        suhu: '36.5 °C',
        gigi: 'Sehat / Tidak Ada Karies',
        visus: '6/6 (Normal)',
        alergi: 'Tidak ada alergi obat/makanan',
        intervensi: 'Pemeriksaan rutin Puskesmas Mulyorejo, diberikan suplemen multivitamin dan tablet tambah darah berkala.',
        peringkat: 3,
        jumlahSiswa: 32,
        nilaiRata: 88.4,
        semester: 'Semester Genap',
        tahfidz: 'Juz 29 & 30 Mutqin',
        prestasi: 'Juara 2 Olimpiade Matematika Tingkat Kota',
        delegasi: 'Finalis MTQ Remaja Surabaya 2026',
        kategoriBimbingan: 'Keaktifan Belajar Asrama',
        indikatorAdab: 'Sangat Baik (Teladan)',
        konselor: 'Ustadz Ahmad Fauzan',
        catatanPerilaku: 'Aktif membantu adik kelas saat jam belajar malam dan konsisten mengikuti salat berjamaah subuh.',
        evaluasiKamar: 'Kebersihan kamar dan kerapian lemari pribadi sangat terjaga.',
        createdAt: '2026-03-14T10:00:00Z',
      },
      {
        anakId: secondChild.id,
        anakNama: secondChild.nama,
        noInduk: secondChild.noInduk,
        tanggal: '2026-03-10',
        petugas: 'Bidan Ratna Sari',
        tb: 142.0,
        bb: 35.0,
        imt: '17.4',
        statusGizi: 'Gizi Baik (Normal)',
        goldar: 'A+',
        tensi: '100/70 mmHg',
        hb: '12.8 g/dL',
        suhu: '36.4 °C',
        gigi: 'Sehat / Tidak Ada Karies',
        visus: '6/6 (Normal)',
        alergi: 'Alergi debu ringan',
        intervensi: 'Pemberian vitamin A dan edukasi kebersihan gigi.',
        peringkat: 2,
        jumlahSiswa: 28,
        nilaiRata: 91.0,
        semester: 'Semester Genap',
        tahfidz: 'Juz 30 Lancar',
        prestasi: 'Juara 1 Lomba Menggambar Islami SD',
        delegasi: 'Kader UKS Sekolah',
        kategoriBimbingan: 'Interaksi Sosial & Kepribadian',
        indikatorAdab: 'Sangat Baik (Teladan)',
        konselor: 'Ustadzah Khadijah',
        catatanPerilaku: 'Mudah bergaul, ceria, dan rajin mengaji setelah maghrib.',
        evaluasiKamar: 'Rapi dan mandiri merapikan perlengkapan sekolah.',
        createdAt: '2026-03-10T09:00:00Z',
      },
    ];
    for (const j of seedJejak) {
      await addRecord(STORES.JEJAK, j);
    }
  }

  const existingAlumni = await getAllRecords(STORES.ALUMNI);
  if (existingAlumni.length === 0) {
    const seedAlumni = [
      {
        noAlumni: 'AL-2022-014',
        tahunLulus: '2022',
        nama: 'Rian Hidayatullah',
        asalSekolah: 'Alumni SMKN 5 Surabaya',
        kategoriStatus: 'KERJA',
        statusLabel: 'Bekerja',
        institusi: 'PT Astra International',
        cabang: 'Cabang Surabaya',
        bidang: 'Teknologi Informasi',
        jabatan: 'Junior Programmer',
        createdAt: '2024-02-10T08:00:00Z',
      },
      {
        noAlumni: 'AL-2023-029',
        tahunLulus: '2023',
        nama: 'Nadia Safitri',
        asalSekolah: 'Alumni SMAN 16 Surabaya',
        kategoriStatus: 'KULIAH',
        statusLabel: 'Kuliah',
        institusi: 'Universitas Airlangga',
        cabang: 'Kampus B Surabaya',
        bidang: 'Kesehatan Masyarakat',
        jabatan: 'Mahasiswi Beasiswa KIP',
        createdAt: '2024-08-15T08:00:00Z',
      },
      {
        noAlumni: 'AL-2021-007',
        tahunLulus: '2021',
        nama: 'Bagus Prasetyo',
        asalSekolah: 'Alumni SMKN 1 Surabaya',
        kategoriStatus: 'KERJA',
        statusLabel: 'Bekerja',
        institusi: 'PT Telkom Akses',
        cabang: 'Area Jawa Timur',
        bidang: 'Jaringan Telekomunikasi',
        jabatan: 'Teknisi Senior Fiber',
        createdAt: '2023-05-20T08:00:00Z',
      },
      {
        noAlumni: 'AL-2020-003',
        tahunLulus: '2020',
        nama: 'Siti Marfuah',
        asalSekolah: 'Alumni SMK Negeri 6 Sby',
        kategoriStatus: 'USAHA',
        statusLabel: 'Wirausaha',
        institusi: 'Dapur Berkah Al-Hasan',
        cabang: 'Mulyorejo, Surabaya',
        bidang: 'Kuliner & Katering',
        jabatan: 'Pemilik Usaha',
        createdAt: '2023-01-11T08:00:00Z',
      },
    ];
    for (const al of seedAlumni) {
      await addRecord(STORES.ALUMNI, al);
    }
  }

  const existingDonasi = await getAllRecords(STORES.DONASI);
  if (existingDonasi.length === 0) {
    const seedDonasi = [
      {
        noResi: 'AH-DN-20250314-001',
        namaDonatur: 'H. Bambang Wijaya',
        akad: 'Infaq Pendidikan',
        telp: '081234500111',
        email: 'bambang.wijaya@email.com',
        pesan: 'Semoga bermanfaat untuk kebutuhan sekolah anak-anak panti.',
        tanggal: '14 Mar 2025',
        waktu: '09:42 WIB',
        nominal: 25000000,
        kanal: 'QRIS',
        statusVerifikasi: 'Terverifikasi',
        createdAt: '2025-03-14T09:42:00Z',
      },
      {
        noResi: 'AH-DN-20250313-002',
        noUrut: 2,
        namaDonatur: 'Ibu Hj. Ratna Kusuma',
        akad: 'Zakat Maal',
        telp: '081357890222',
        email: 'ratna.kusuma@email.com',
        pesan: 'Titip doa untuk kesehatan keluarga kami.',
        tanggal: '13 Mar 2025',
        waktu: '14:15 WIB',
        nominal: 5000000,
        kanal: 'Transfer BSI',
        statusVerifikasi: 'Terverifikasi',
        createdAt: '2025-03-13T14:15:00Z',
      },
      {
        noResi: 'AH-DN-20250312-003',
        namaDonatur: 'PT Sinar Harapan Sejahtera',
        akad: 'Sedekah Operasional',
        telp: '0315941234',
        email: 'csr@sinarharapan.co.id',
        pesan: 'Dukungan konsumsi harian anak asuh bulan Maret.',
        tanggal: '12 Mar 2025',
        waktu: '11:05 WIB',
        nominal: 12500000,
        kanal: 'Transfer Mandiri',
        statusVerifikasi: 'Terverifikasi',
        createdAt: '2025-03-12T11:05:00Z',
      },
      {
        noResi: 'AH-DN-20250311-004',
        namaDonatur: 'Hamba Allah',
        akad: 'Sedekah Jariyah',
        telp: '085611223344',
        email: 'donatur@alhasan-sby.or.id',
        pesan: 'Untuk biaya renovasi perpustakaan asrama.',
        tanggal: '11 Mar 2025',
        waktu: '16:30 WIB',
        nominal: 2500000,
        kanal: 'Transfer BCA',
        statusVerifikasi: 'Menunggu Verifikasi',
        createdAt: '2025-03-11T16:30:00Z',
      },
    ];
    for (const d of seedDonasi) {
      await addRecord(STORES.DONASI, d);
    }
  }

  const existingPengeluaran = await getAllRecords(STORES.PENGELUARAN);
  if (existingPengeluaran.length === 0) {
    await addRecord(STORES.PENGELUARAN, {
      keterangan: 'Operasional Pendidikan, Konsumsi & Kesehatan Anak Asuh Q1',
      nominal: 14800000,
      tanggal: '2025-03-14',
      petugas: 'Siti Aminah',
      createdAt: '2025-03-14T08:00:00Z',
    });
  }
}

// ============================================================================
// REAL AUTHENTICATION API
// ============================================================================

async function authenticateUser(identifier, password) {
  const cleanId = (identifier || '').trim().toLowerCase();
  if (!cleanId || !password) {
    return { ok: false, message: 'Username/Email dan password wajib diisi.' };
  }

  const users = await getAllRecords(STORES.USERS);
  const found = users.find(
    (u) => u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId
  );

  if (!found) {
    return { ok: false, message: 'Akun tidak ditemukan. Periksa username atau email Anda.' };
  }

  const inputHash = await hashPassword(password);
  if (inputHash !== found.passwordHash) {
    return { ok: false, message: 'Password salah. Silakan coba lagi.' };
  }

  found.lastLogin = new Date().toISOString();
  await putRecord(STORES.USERS, found);

  const safeUser = {
    id: found.id,
    username: found.username,
    email: found.email,
    fullName: found.fullName,
    roleTitle: found.roleTitle,
    role: found.role,
    status: found.status,
  };
  return { ok: true, user: safeUser };
}

async function registerUserAccount({ username, email, password, fullName, roleTitle }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanName = (fullName || '').trim();
  const cleanRole = (roleTitle || 'Pengurus Panti').trim();

  if (!cleanUsername || !cleanEmail || !password || !cleanName) {
    return { ok: false, message: 'Semua kolom pendaftaran akun wajib diisi.' };
  }
  if (password.length < 6) {
    return { ok: false, message: 'Password minimal 6 karakter.' };
  }

  const users = await getAllRecords(STORES.USERS);
  const duplicate = users.find(
    (u) => u.username.toLowerCase() === cleanUsername || u.email.toLowerCase() === cleanEmail
  );
  if (duplicate) {
    return { ok: false, message: 'Username atau email sudah terdaftar.' };
  }

  const newUser = {
    username: cleanUsername,
    email: cleanEmail,
    passwordHash: await hashPassword(password),
    fullName: cleanName,
    roleTitle: cleanRole,
    role: 'pengurus',
    status: 'Pengurus Aktif',
    createdAt: new Date().toISOString(),
  };
  const newId = await addRecord(STORES.USERS, newUser);
  return {
    ok: true,
    user: {
      id: newId,
      username: newUser.username,
      email: newUser.email,
      fullName: newUser.fullName,
      roleTitle: newUser.roleTitle,
      role: newUser.role,
      status: newUser.status,
    },
  };
}

function saveSession(user, rememberMe) {
  const payload = JSON.stringify({
    user,
    loggedInAt: new Date().toISOString(),
  });
  sessionStorage.setItem(SESSION_KEY, payload);
  if (rememberMe) {
    localStorage.setItem(SESSION_KEY, payload);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

function getSessionUser() {
  const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && parsed.user ? parsed.user : null;
  } catch {
    return null;
  }
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
}
