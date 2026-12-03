<?php
// ============================================================================
// KONFIGURASI DATABASE PHP (PDO SQLite Default / Opsional MySQL)
// Panti Asuhan Maranatha
// ============================================================================

function loadEnvFile(string $envPath): array {
    $vars = [];
    if (!is_file($envPath)) {
        return $vars;
    }
    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!$lines) {
        return $vars;
    }
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));
        $vars[$key] = trim($val, "\"'");
    }
    return $vars;
}

$envVars = loadEnvFile(__DIR__ . DIRECTORY_SEPARATOR . '.env');
$envGet = static fn (string $k, string $default): string => $envVars[$k] ?? $default;

define('DB_DRIVER', $envGet('DB_DRIVER', 'sqlite'));
$sqliteRel = $envGet('SQLITE_PATH', 'database/alhasan.sqlite');
define('SQLITE_PATH', str_starts_with($sqliteRel, DIRECTORY_SEPARATOR) || preg_match('/^[A-Za-z]:/', $sqliteRel)
    ? $sqliteRel
    : __DIR__ . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $sqliteRel));

define('MYSQL_HOST', $envGet('MYSQL_HOST', '127.0.0.1'));
define('MYSQL_PORT', $envGet('MYSQL_PORT', '3306'));
define('MYSQL_DB', $envGet('MYSQL_DB', 'maranatha_sim'));
define('MYSQL_USER', $envGet('MYSQL_USER', 'root'));
define('MYSQL_PASS', $envGet('MYSQL_PASS', ''));

function getPDO(): PDO {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    if (DB_DRIVER === 'mysql') {
        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', MYSQL_HOST, MYSQL_PORT, MYSQL_DB);
        $pdo = new PDO($dsn, MYSQL_USER, MYSQL_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    } else {
        $dbDir = dirname(SQLITE_PATH);
        if (!is_dir($dbDir)) {
            mkdir($dbDir, 0775, true);
        }
        $pdo = new PDO('sqlite:' . SQLITE_PATH, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA foreign_keys = ON;');
    }

    initializeSchemaAndSeed($pdo);
    return $pdo;
}

function initializeSchemaAndSeed(PDO $pdo): void {
    $autoInc = DB_DRIVER === 'mysql' ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id $autoInc,
            username VARCHAR(80) NOT NULL UNIQUE,
            email VARCHAR(120) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            full_name VARCHAR(120) NOT NULL,
            role_title VARCHAR(100) NOT NULL,
            role VARCHAR(40) NOT NULL DEFAULT 'pengurus',
            status VARCHAR(40) NOT NULL DEFAULT 'Admin Aktif',
            last_login VARCHAR(40) DEFAULT NULL,
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS anak_asuh (
            id $autoInc,
            no_induk VARCHAR(50) NOT NULL UNIQUE,
            nama VARCHAR(150) NOT NULL,
            gender VARCHAR(20) NOT NULL,
            usia INT NOT NULL,
            kelas VARCHAR(40) NOT NULL,
            jenjang VARCHAR(20) NOT NULL,
            asal VARCHAR(120) NOT NULL,
            wali VARCHAR(120) NOT NULL,
            status VARCHAR(40) NOT NULL DEFAULT 'Asrama Aktif',
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS rekam_jejak (
            id $autoInc,
            anak_id INT NOT NULL,
            anak_nama VARCHAR(150) NOT NULL,
            no_induk VARCHAR(50) NOT NULL,
            tanggal VARCHAR(30) NOT NULL,
            petugas VARCHAR(120) NOT NULL,
            tb DECIMAL(5,1) NOT NULL,
            bb DECIMAL(5,1) NOT NULL,
            imt VARCHAR(20) NOT NULL,
            status_gizi VARCHAR(60) NOT NULL,
            goldar VARCHAR(10) NOT NULL,
            tensi VARCHAR(40) NOT NULL,
            hb VARCHAR(30) NOT NULL,
            suhu VARCHAR(20) NOT NULL,
            gigi VARCHAR(80) NOT NULL,
            visus VARCHAR(50) NOT NULL,
            alergi VARCHAR(150) NOT NULL,
            intervensi TEXT NOT NULL,
            peringkat INT NOT NULL,
            jumlah_siswa INT NOT NULL,
            nilai_rata DECIMAL(5,1) NOT NULL,
            semester VARCHAR(40) NOT NULL,
            tahfidz VARCHAR(120) NOT NULL,
            prestasi VARCHAR(200) DEFAULT '',
            delegasi VARCHAR(200) DEFAULT '',
            kategori_bimbingan VARCHAR(80) NOT NULL,
            indikator_adab VARCHAR(80) NOT NULL,
            konselor VARCHAR(120) NOT NULL,
            catatan_perilaku TEXT NOT NULL,
            evaluasi_kamar TEXT NOT NULL,
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS alumni (
            id $autoInc,
            no_alumni VARCHAR(50) NOT NULL,
            tahun_lulus INT NOT NULL,
            nama VARCHAR(150) NOT NULL,
            asal_sekolah VARCHAR(150) NOT NULL,
            kategori_status VARCHAR(30) NOT NULL,
            status_label VARCHAR(40) NOT NULL,
            institusi VARCHAR(150) NOT NULL,
            cabang VARCHAR(120) DEFAULT '',
            bidang VARCHAR(120) DEFAULT '',
            jabatan VARCHAR(120) NOT NULL,
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS donasi (
            id $autoInc,
            no_resi VARCHAR(60) NOT NULL UNIQUE,
            nama_donatur VARCHAR(150) NOT NULL,
            akad VARCHAR(80) NOT NULL,
            telp VARCHAR(40) DEFAULT '-',
            email VARCHAR(120) DEFAULT '-',
            pesan TEXT,
            tanggal VARCHAR(40) NOT NULL,
            waktu VARCHAR(30) NOT NULL,
            nominal BIGINT NOT NULL,
            kanal VARCHAR(60) NOT NULL,
            status_verifikasi VARCHAR(40) NOT NULL DEFAULT 'Menunggu Verifikasi',
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pengeluaran (
            id $autoInc,
            keterangan VARCHAR(255) NOT NULL,
            nominal BIGINT NOT NULL,
            tanggal VARCHAR(30) NOT NULL,
            petugas VARCHAR(120) NOT NULL,
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS berita_homepage (
            id $autoInc,
            kategori VARCHAR(80) NOT NULL,
            judul VARCHAR(200) NOT NULL,
            ringkasan TEXT NOT NULL,
            tanggal VARCHAR(40) NOT NULL,
            foto_path VARCHAR(255) DEFAULT '',
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS galeri_foto (
            id $autoInc,
            judul VARCHAR(180) NOT NULL,
            kategori VARCHAR(80) NOT NULL,
            image_path VARCHAR(255) NOT NULL,
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS donasi_barang (
            id $autoInc,
            nama_pengirim VARCHAR(150) NOT NULL,
            email_pengirim VARCHAR(150) DEFAULT '',
            jenis_barang VARCHAR(200) NOT NULL,
            no_resi VARCHAR(100) NOT NULL,
            foto_path VARCHAR(255) NOT NULL,
            bukti_terima_foto VARCHAR(255) DEFAULT '',
            catatan_penerimaan TEXT,
            email_terkirim_at VARCHAR(40) DEFAULT '',
            tanggal VARCHAR(40) NOT NULL,
            status_verifikasi VARCHAR(40) NOT NULL DEFAULT 'Menunggu Verifikasi',
            created_at VARCHAR(40) NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_settings (
            setting_key VARCHAR(80) PRIMARY KEY,
            setting_value VARCHAR(255) NOT NULL
        );
    ");

    // Migrasi kolom baru pada donasi_barang untuk database yang sudah ada
    $existingCols = [];
    if (DB_DRIVER === 'mysql') {
        $colRows = $pdo->query("SHOW COLUMNS FROM donasi_barang")->fetchAll();
        foreach ($colRows as $cr) {
            $existingCols[] = $cr['Field'];
        }
    } else {
        $colRows = $pdo->query("PRAGMA table_info(donasi_barang)")->fetchAll();
        foreach ($colRows as $cr) {
            $existingCols[] = $cr['name'];
        }
    }
    if (!in_array('email_pengirim', $existingCols, true)) {
        $pdo->exec("ALTER TABLE donasi_barang ADD COLUMN email_pengirim VARCHAR(150) DEFAULT ''");
    }
    if (!in_array('bukti_terima_foto', $existingCols, true)) {
        $pdo->exec("ALTER TABLE donasi_barang ADD COLUMN bukti_terima_foto VARCHAR(255) DEFAULT ''");
    }
    if (!in_array('catatan_penerimaan', $existingCols, true)) {
        $pdo->exec("ALTER TABLE donasi_barang ADD COLUMN catatan_penerimaan TEXT");
    }
    if (!in_array('email_terkirim_at', $existingCols, true)) {
        $pdo->exec("ALTER TABLE donasi_barang ADD COLUMN email_terkirim_at VARCHAR(40) DEFAULT ''");
    }

    // Seed Users jika kosong
    $userCount = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($userCount === 0) {
        $now = date('c');
        $stmt = $pdo->prepare('INSERT INTO users (username, email, password_hash, full_name, role_title, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        $users = [
            ['hesikel', 'hesikel@maranatha.or.id', password_hash('Password123!', PASSWORD_DEFAULT), 'Hesikel', 'Ketua Pengurus', 'admin', 'Admin Aktif', $now],
            ['pengurus', 'pengurus@maranatha.or.id', password_hash('pengurus123', PASSWORD_DEFAULT), 'Bapak Antonius Wijaya', 'Pembina Asrama', 'pengurus', 'Pengurus Aktif', $now],
            ['bendahara', 'bendahara@maranatha.or.id', password_hash('bendahara123', PASSWORD_DEFAULT), 'Ibu Margaretha', 'Bendahara Keuangan', 'bendahara', 'Admin Aktif', $now],
        ];
        foreach ($users as $u) {
            $stmt->execute($u);
        }
    }

    // Seed Anak Asuh jika kosong
    $anakCount = (int) $pdo->query('SELECT COUNT(*) FROM anak_asuh')->fetchColumn();
    if ($anakCount === 0) {
        $stmt = $pdo->prepare('INSERT INTO anak_asuh (no_induk, nama, gender, usia, kelas, jenjang, asal, wali, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $anakList = [
            ['MR-2024-041', 'Daniel Pratama Wijaya', 'Putra', 15, 'Kelas 9', 'SMP', 'Surabaya, Jawa Timur', 'Ibu Ratna Dewi', 'Asrama Aktif', '2024-07-10T08:00:00+07:00'],
            ['MR-2023-018', 'Clara Natalia Putri', 'Putri', 11, 'Kelas 5', 'SD', 'Sidoarjo, Jawa Timur', 'Bapak Ridwan', 'Asrama Aktif', '2023-07-12T08:00:00+07:00'],
            ['MR-2022-009', 'Kevin Andreas Saputra', 'Putra', 17, 'Kelas 11', 'SMA', 'Lamongan, Jawa Timur', 'Bapak Supriyanto', 'Asrama Aktif', '2022-07-15T08:00:00+07:00'],
            ['MR-2025-052', 'Grace Evelina Santoso', 'Putri', 14, 'Kelas 8', 'SMP', 'Gresik, Jawa Timur', 'Ibu Ester Susanti', 'Binaan Aktif', '2025-01-18T08:00:00+07:00'],
        ];
        foreach ($anakList as $a) {
            $stmt->execute($a);
        }
    }

    // Seed Rekam Jejak jika kosong
    $jejakCount = (int) $pdo->query('SELECT COUNT(*) FROM rekam_jejak')->fetchColumn();
    if ($jejakCount === 0) {
        $anakRows = $pdo->query('SELECT id, nama, no_induk FROM anak_asuh ORDER BY id ASC LIMIT 2')->fetchAll();
        if (count($anakRows) > 0) {
            $stmt = $pdo->prepare('INSERT INTO rekam_jejak (
                anak_id, anak_nama, no_induk, tanggal, petugas, tb, bb, imt, status_gizi,
                goldar, tensi, hb, suhu, gigi, visus, alergi, intervensi,
                peringkat, jumlah_siswa, nilai_rata, semester, tahfidz, prestasi, delegasi,
                kategori_bimbingan, indikator_adab, konselor, catatan_perilaku, evaluasi_kamar, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

            $first = $anakRows[0];
            $stmt->execute([
                $first['id'], $first['nama'], $first['no_induk'], '2026-03-14', 'dr. Clarissa Putri',
                164.0, 52.5, '19.5', 'Gizi Baik (Normal)',
                'O+', '110/70 mmHg', '13.5 g/dL', '36.5 °C', 'Sehat / Tidak Ada Karies', '6/6 (Normal)',
                'Tidak ada alergi obat/makanan',
                'Pemeriksaan rutin Puskesmas Mulyorejo, diberikan suplemen multivitamin dan tablet tambah darah berkala.',
                3, 32, 88.4, 'Semester Genap', 'Paduan Suara & Pramuka',
                'Juara 2 Olimpiade Matematika Tingkat Kota', 'Finalis Lomba Cerdas Cermat Surabaya 2026',
                'Keaktifan Belajar Asrama', 'Sangat Baik (Teladan)', 'Bapak Antonius Wijaya',
                'Aktif membantu adik kelas saat jam belajar malam dan konsisten mengikuti apel kebersamaan pagi.',
                'Kebersihan kamar dan kerapian lemari pribadi sangat terjaga.',
                '2026-03-14T10:00:00+07:00'
            ]);

            if (isset($anakRows[1])) {
                $second = $anakRows[1];
                $stmt->execute([
                    $second['id'], $second['nama'], $second['no_induk'], '2026-03-10', 'Bidan Ratna Sari',
                    142.0, 35.0, '17.4', 'Gizi Baik (Normal)',
                    'A+', '100/70 mmHg', '12.8 g/dL', '36.4 °C', 'Sehat / Tidak Ada Karies', '6/6 (Normal)',
                    'Alergi debu ringan',
                    'Pemberian vitamin A dan edukasi kebersihan gigi berkala.',
                    2, 28, 91.0, 'Semester Genap', 'Seni Lukis & Musik',
                    'Juara 1 Lomba Menggambar Tingkat Kota', 'Kader UKS Asrama',
                    'Interaksi Sosial & Kepribadian', 'Sangat Baik (Teladan)', 'Ibu Maria Magdalena',
                    'Mudah bergaul, ceria, dan rajin mengikuti kegiatan belajar kelompok malam.',
                    'Rapi dan mandiri merapikan perlengkapan belajar.',
                    '2026-03-10T09:00:00+07:00'
                ]);
            }
        }
    }

    // Seed Alumni jika kosong
    $alumniCount = (int) $pdo->query('SELECT COUNT(*) FROM alumni')->fetchColumn();
    if ($alumniCount === 0) {
        $stmt = $pdo->prepare('INSERT INTO alumni (no_alumni, tahun_lulus, nama, asal_sekolah, kategori_status, status_label, institusi, cabang, bidang, jabatan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $alumniList = [
            ['AL-2022-014', 2022, 'Rian Hidayatullah', 'Alumni SMKN 5 Surabaya', 'KERJA', 'Bekerja', 'PT Astra International', 'Cabang Surabaya', 'Teknologi Informasi', 'Junior Programmer', '2024-02-10T08:00:00+07:00'],
            ['AL-2023-029', 2023, 'Nadia Safitri', 'Alumni SMAN 16 Surabaya', 'KULIAH', 'Kuliah', 'Universitas Airlangga', 'Kampus B Surabaya', 'Kesehatan Masyarakat', 'Mahasiswi Beasiswa KIP', '2024-08-15T08:00:00+07:00'],
            ['AL-2021-007', 2021, 'Bagus Prasetyo', 'Alumni SMKN 1 Surabaya', 'KERJA', 'Bekerja', 'PT Telkom Akses', 'Area Jawa Timur', 'Jaringan Telekomunikasi', 'Teknisi Senior Fiber', '2023-05-20T08:00:00+07:00'],
            ['AL-2020-003', 2020, 'Siti Marfuah', 'Alumni SMK Negeri 6 Sby', 'USAHA', 'Wirausaha', 'Dapur Berkah Maranatha', 'Mulyorejo, Surabaya', 'Kuliner & Katering', 'Pemilik Usaha', '2023-01-11T08:00:00+07:00'],
        ];
        foreach ($alumniList as $al) {
            $stmt->execute($al);
        }
    }

    $seedDisabledStmt = $pdo->prepare("SELECT setting_value FROM app_settings WHERE setting_key = 'donasi_seed_disabled'");
    $seedDisabledStmt->execute();
    $donasiSeedDisabled = $seedDisabledStmt->fetchColumn() === '1';

    // Seed Donasi jika kosong dan belum pernah dikosongkan
    $donasiCount = (int) $pdo->query('SELECT COUNT(*) FROM donasi')->fetchColumn();
    if ($donasiCount === 0 && !$donasiSeedDisabled) {
        $stmt = $pdo->prepare('INSERT INTO donasi (no_resi, nama_donatur, akad, telp, email, pesan, tanggal, waktu, nominal, kanal, status_verifikasi, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $donasiList = [
            ['MR-DN-20250314-001', 'Bapak Bambang Wijaya', 'Donasi Pendidikan', '081234500111', 'bambang.wijaya@email.com', 'Semoga bermanfaat untuk kebutuhan sekolah anak-anak panti.', '14 Mar 2025', '09:42 WIB', 25000000, 'QRIS', 'Terverifikasi', '2025-03-14T09:42:00+07:00'],
            ['MR-DN-20250313-002', 'Ibu Ratna Kusuma', 'Donasi Kesejahteraan', '081357890222', 'ratna.kusuma@email.com', 'Salam hangat dan dukungan untuk kesehatan anak-anak.', '13 Mar 2025', '14:15 WIB', 5000000, 'Transfer BNI', 'Terverifikasi', '2025-03-13T14:15:00+07:00'],
            ['MR-DN-20250312-003', 'PT Sinar Harapan Sejahtera', 'Donasi Operasional', '0315941234', 'csr@sinarharapan.co.id', 'Dukungan konsumsi harian anak asuh bulan Maret.', '12 Mar 2025', '11:05 WIB', 12500000, 'Transfer Mandiri', 'Terverifikasi', '2025-03-12T11:05:00+07:00'],
            ['MR-DN-20250311-004', 'Donatur Anonim', 'Donasi Pembangunan', '085611223344', 'donatur@maranatha.or.id', 'Untuk biaya renovasi perpustakaan asrama.', '11 Mar 2025', '16:30 WIB', 2500000, 'Transfer BCA', 'Menunggu Verifikasi', '2025-03-11T16:30:00+07:00'],
        ];
        foreach ($donasiList as $d) {
            $stmt->execute($d);
        }
    }

    // Seed Pengeluaran jika kosong dan belum pernah dikosongkan
    $keluarCount = (int) $pdo->query('SELECT COUNT(*) FROM pengeluaran')->fetchColumn();
    if ($keluarCount === 0 && !$donasiSeedDisabled) {
        $stmt = $pdo->prepare('INSERT INTO pengeluaran (keterangan, nominal, tanggal, petugas, created_at) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([
            'Operasional Pendidikan, Konsumsi & Kesehatan Anak Asuh Q1',
            14800000,
            '2025-03-14',
            'Ibu Margaretha',
            '2025-03-14T08:00:00+07:00',
        ]);
    }

    // Seed Berita Homepage jika kosong
    $beritaCount = (int) $pdo->query('SELECT COUNT(*) FROM berita_homepage')->fetchColumn();
    if ($beritaCount === 0) {
        $stmt = $pdo->prepare('INSERT INTO berita_homepage (kategori, judul, ringkasan, tanggal, foto_path, created_at) VALUES (?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            'KESEHATAN & PEMBINAAN',
            'Pemeriksaan Berkala Puskesmas & Evaluasi Semester Anak Asuh',
            'Seluruh anak asuh asrama mengikuti pengukuran antropometri, pemeriksaan kesehatan gigi, visus mata, serta pencatatan capaian nilai rapor dan kegiatan ekstrakurikuler. Hasil pemeriksaan dicatat langsung ke dalam modul Rekam Jejak Perkembangan di Portal SIM.',
            '26 Nov 2026',
            '',
            date('c'),
        ]);
    }

    // Bersihkan istilah keagamaan pada data bawaan yang sudah terlanjur tersimpan di SQLite
    $pdo->exec("UPDATE anak_asuh SET status = 'Asrama Aktif' WHERE status = 'Mukim Aktif'");
    $pdo->exec("UPDATE donasi SET akad = 'Donasi Pendidikan' WHERE akad = 'Infaq Pendidikan'");
    $pdo->exec("UPDATE donasi SET akad = 'Donasi Kesejahteraan' WHERE akad = 'Zakat Maal'");
    $pdo->exec("UPDATE donasi SET akad = 'Donasi Operasional' WHERE akad = 'Sedekah Operasional'");
    $pdo->exec("UPDATE donasi SET akad = 'Donasi Pembangunan' WHERE akad = 'Sedekah Jariyah'");
    $pdo->exec("UPDATE donasi SET nama_donatur = 'Donatur Anonim' WHERE nama_donatur = 'Hamba Allah'");
    $pdo->exec("UPDATE donasi SET kanal = 'Transfer BNI' WHERE kanal = 'Transfer BSI'");
    $pdo->exec("UPDATE users SET full_name = 'Bapak Antonius Wijaya' WHERE full_name = 'Ustadz Ahmad Fauzan'");
    $pdo->exec("UPDATE users SET full_name = 'Ibu Margaretha' WHERE full_name = 'Siti Aminah'");
}
