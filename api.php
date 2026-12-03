<?php
// ============================================================================
// REST API PHP & AUTENTIKASI SESI NYATA
// Panti Asuhan Maranatha
// ============================================================================

session_start();
require_once __DIR__ . '/config.php';

date_default_timezone_set('Asia/Jakarta');

function jsonResponse(array $payload, int $statusCode = 200): void {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function getJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function requireAuth(): array {
    if (empty($_SESSION['user'])) {
        jsonResponse(['ok' => false, 'message' => 'Sesi berakhir atau belum login. Silakan masuk terlebih dahulu.'], 401);
    }
    return $_SESSION['user'];
}

function formatTanggalIndo(DateTime $dt): string {
    $bulan = [
        1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun',
        7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des'
    ];
    return $dt->format('d') . ' ' . $bulan[(int) $dt->format('n')] . ' ' . $dt->format('Y');
}

try {
    $pdo = getPDO();
    $action = $_GET['action'] ?? '';

    switch ($action) {
        case 'ping':
            jsonResponse(['ok' => true, 'driver' => DB_DRIVER]);

        case 'public_stats':
            $anakCount = (int) $pdo->query('SELECT COUNT(*) FROM anak_asuh')->fetchColumn();
            $totalDonasi = (int) $pdo->query('SELECT COALESCE(SUM(nominal), 0) FROM donasi')->fetchColumn();
            $berita = $pdo->query('SELECT * FROM berita_homepage ORDER BY id DESC')->fetchAll();
            $galeri = $pdo->query('SELECT * FROM galeri_foto ORDER BY id DESC')->fetchAll();
            jsonResponse([
                'ok' => true,
                'anakCount' => $anakCount,
                'totalDonasi' => $totalDonasi,
                'berita' => $berita,
                'galeri' => $galeri,
                'user' => $_SESSION['user'] ?? null,
            ]);

        case 'login':
            $body = getJsonBody();
            $identifier = strtolower(trim((string) ($body['identifier'] ?? '')));
            $password = (string) ($body['password'] ?? '');

            if ($identifier === '' || $password === '') {
                jsonResponse(['ok' => false, 'message' => 'Username/Email dan password wajib diisi.'], 400);
            }

            $stmt = $pdo->prepare('SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ? LIMIT 1');
            $stmt->execute([$identifier, $identifier]);
            $user = $stmt->fetch();

            if (!$user || !password_verify($password, $user['password_hash'])) {
                jsonResponse(['ok' => false, 'message' => 'Username/Email atau password salah.'], 401);
            }

            $pdo->prepare('UPDATE users SET last_login = ? WHERE id = ?')->execute([date('c'), $user['id']]);

            $safeUser = [
                'id' => (int) $user['id'],
                'username' => $user['username'],
                'email' => $user['email'],
                'fullName' => $user['full_name'],
                'roleTitle' => $user['role_title'],
                'role' => $user['role'],
                'status' => $user['status'],
            ];
            $_SESSION['user'] = $safeUser;

            jsonResponse(['ok' => true, 'user' => $safeUser]);

        case 'logout':
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
            }
            session_destroy();
            jsonResponse(['ok' => true]);

        case 'dashboard_data':
            $user = requireAuth();
            $anak = $pdo->query('SELECT * FROM anak_asuh ORDER BY id DESC')->fetchAll();
            $jejak = $pdo->query('SELECT * FROM rekam_jejak ORDER BY tanggal DESC, id DESC')->fetchAll();
            $alumni = $pdo->query('SELECT * FROM alumni ORDER BY id DESC')->fetchAll();
            $donasi = $pdo->query('SELECT * FROM donasi ORDER BY id DESC')->fetchAll();
            $donasiBarang = $pdo->query('SELECT * FROM donasi_barang ORDER BY id DESC')->fetchAll();
            $pengeluaran = $pdo->query('SELECT * FROM pengeluaran ORDER BY id DESC')->fetchAll();
            $berita = $pdo->query('SELECT * FROM berita_homepage ORDER BY id DESC')->fetchAll();
            $galeri = $pdo->query('SELECT * FROM galeri_foto ORDER BY id DESC')->fetchAll();
            $users = $pdo->query('SELECT id, username, email, full_name, role_title, role, status, last_login, created_at FROM users ORDER BY id ASC')->fetchAll();

            jsonResponse([
                'ok' => true,
                'user' => $user,
                'anak' => $anak,
                'jejak' => $jejak,
                'alumni' => $alumni,
                'donasi' => $donasi,
                'donasiBarang' => $donasiBarang,
                'pengeluaran' => $pengeluaran,
                'berita' => $berita,
                'galeri' => $galeri,
                'users' => $users,
            ]);

        case 'user_create':
            requireAuth();
            $body = getJsonBody();
            $username = strtolower(trim((string) ($body['username'] ?? '')));
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $fullName = trim((string) ($body['fullName'] ?? ''));
            $roleTitle = trim((string) ($body['roleTitle'] ?? 'Pengurus Panti'));
            $password = (string) ($body['password'] ?? '');

            if ($username === '' || $email === '' || $fullName === '' || strlen($password) < 6) {
                jsonResponse(['ok' => false, 'message' => 'Data akun tidak lengkap atau password kurang dari 6 karakter.'], 400);
            }

            $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?');
            $check->execute([$username, $email]);
            if ($check->fetch()) {
                jsonResponse(['ok' => false, 'message' => 'Username atau email sudah terdaftar.'], 409);
            }

            $stmt = $pdo->prepare('INSERT INTO users (username, email, password_hash, full_name, role_title, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                $username,
                $email,
                password_hash($password, PASSWORD_DEFAULT),
                $fullName,
                $roleTitle,
                'pengurus',
                'Pengurus Aktif',
                date('c'),
            ]);

            jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()]);

        case 'anak_save':
            requireAuth();
            $body = getJsonBody();
            $id = !empty($body['id']) ? (int) $body['id'] : 0;
            $noInduk = trim((string) ($body['noInduk'] ?? ''));
            $nama = trim((string) ($body['nama'] ?? ''));
            $gender = trim((string) ($body['gender'] ?? 'Putra'));
            $usia = (int) ($body['usia'] ?? 0);
            $kelas = trim((string) ($body['kelas'] ?? ''));
            $jenjang = trim((string) ($body['jenjang'] ?? 'SMP'));
            $asal = trim((string) ($body['asal'] ?? ''));
            $wali = trim((string) ($body['wali'] ?? ''));

            if ($noInduk === '' || $nama === '' || $usia <= 0 || $kelas === '' || $asal === '' || $wali === '') {
                jsonResponse(['ok' => false, 'message' => 'Semua kolom anak asuh wajib diisi.'], 400);
            }

            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE anak_asuh SET no_induk = ?, nama = ?, gender = ?, usia = ?, kelas = ?, jenjang = ?, asal = ?, wali = ? WHERE id = ?');
                $stmt->execute([$noInduk, $nama, $gender, $usia, $kelas, $jenjang, $asal, $wali, $id]);
                jsonResponse(['ok' => true, 'id' => $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO anak_asuh (no_induk, nama, gender, usia, kelas, jenjang, asal, wali, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([$noInduk, $nama, $gender, $usia, $kelas, $jenjang, $asal, $wali, 'Asrama Aktif', date('c')]);
                jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()]);
            }

        case 'anak_delete':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            if ($id <= 0) {
                jsonResponse(['ok' => false, 'message' => 'ID anak asuh tidak valid.'], 400);
            }

            $pdo->beginTransaction();
            try {
                $pdo->prepare('DELETE FROM rekam_jejak WHERE anak_id = ?')->execute([$id]);
                $stmt = $pdo->prepare('DELETE FROM anak_asuh WHERE id = ?');
                $stmt->execute([$id]);
                if ($stmt->rowCount() === 0) {
                    $pdo->rollBack();
                    jsonResponse(['ok' => false, 'message' => 'Data anak asuh tidak ditemukan.'], 404);
                }
                $pdo->commit();
                jsonResponse(['ok' => true, 'deletedId' => $id]);
            } catch (Throwable $deleteErr) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $deleteErr;
            }

        case 'jejak_save':
            requireAuth();
            $body = getJsonBody();
            $anakId = (int) ($body['anakId'] ?? 0);
            $anakStmt = $pdo->prepare('SELECT id, nama, no_induk FROM anak_asuh WHERE id = ?');
            $anakStmt->execute([$anakId]);
            $child = $anakStmt->fetch();

            if (!$child) {
                jsonResponse(['ok' => false, 'message' => 'Anak asuh tidak ditemukan.'], 404);
            }

            $tb = (float) ($body['tb'] ?? 0);
            $bb = (float) ($body['bb'] ?? 0);
            $imt = $tb > 0 ? number_format($bb / pow($tb / 100, 2), 1, '.', '') : '0';

            $stmt = $pdo->prepare('INSERT INTO rekam_jejak (
                anak_id, anak_nama, no_induk, tanggal, petugas, tb, bb, imt, status_gizi,
                goldar, tensi, hb, suhu, gigi, visus, alergi, intervensi,
                peringkat, jumlah_siswa, nilai_rata, semester, tahfidz, prestasi, delegasi,
                kategori_bimbingan, indikator_adab, konselor, catatan_perilaku, evaluasi_kamar, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

            $stmt->execute([
                $child['id'],
                $child['nama'],
                $child['no_induk'],
                trim((string) ($body['tanggal'] ?? date('Y-m-d'))),
                trim((string) ($body['petugas'] ?? 'Kader Kesehatan')),
                $tb,
                $bb,
                $imt,
                trim((string) ($body['statusGizi'] ?? 'Gizi Baik (Normal)')),
                trim((string) ($body['goldar'] ?? 'O+')),
                trim((string) ($body['tensi'] ?? '110/70 mmHg')),
                trim((string) ($body['hb'] ?? '13.5 g/dL')),
                trim((string) ($body['suhu'] ?? '36.5 °C')),
                trim((string) ($body['gigi'] ?? 'Sehat')),
                trim((string) ($body['visus'] ?? '6/6 (Normal)')),
                trim((string) ($body['alergi'] ?? 'Tidak ada')),
                trim((string) ($body['intervensi'] ?? '-')),
                (int) ($body['peringkat'] ?? 1),
                (int) ($body['jumlahSiswa'] ?? 30),
                (float) ($body['nilaiRata'] ?? 80),
                trim((string) ($body['semester'] ?? 'Semester Genap')),
                trim((string) ($body['tahfidz'] ?? '-')),
                trim((string) ($body['prestasi'] ?? '')),
                trim((string) ($body['delegasi'] ?? '')),
                trim((string) ($body['kategoriBimbingan'] ?? 'Keaktifan Belajar Asrama')),
                trim((string) ($body['indikatorAdab'] ?? 'Baik')),
                trim((string) ($body['konselor'] ?? 'Pengurus')),
                trim((string) ($body['catatanPerilaku'] ?? '-')),
                trim((string) ($body['evaluasiKamar'] ?? '-')),
                date('c'),
            ]);

            jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()]);

        case 'alumni_save':
            requireAuth();
            $body = getJsonBody();
            $id = !empty($body['id']) ? (int) $body['id'] : 0;
            $noAlumni = trim((string) ($body['noAlumni'] ?? ''));
            $tahunLulus = (int) ($body['tahunLulus'] ?? date('Y'));
            $nama = trim((string) ($body['nama'] ?? ''));
            $asalSekolah = trim((string) ($body['asalSekolah'] ?? 'Alumni Panti Asuhan Maranatha'));
            $kategoriStatus = trim((string) ($body['kategoriStatus'] ?? 'KERJA'));
            $institusi = trim((string) ($body['institusi'] ?? ''));
            $cabang = trim((string) ($body['cabang'] ?? 'Surabaya'));
            $bidang = trim((string) ($body['bidang'] ?? '-'));
            $jabatan = trim((string) ($body['jabatan'] ?? ''));

            if ($noAlumni === '' || $nama === '' || $institusi === '' || $jabatan === '') {
                jsonResponse(['ok' => false, 'message' => 'Kolom wajib data alumni belum lengkap.'], 400);
            }

            $labelMap = ['KERJA' => 'Bekerja', 'KULIAH' => 'Kuliah', 'USAHA' => 'Wirausaha'];
            $statusLabel = $labelMap[$kategoriStatus] ?? 'Bekerja';

            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE alumni SET no_alumni = ?, tahun_lulus = ?, nama = ?, asal_sekolah = ?, kategori_status = ?, status_label = ?, institusi = ?, cabang = ?, bidang = ?, jabatan = ? WHERE id = ?');
                $stmt->execute([$noAlumni, $tahunLulus, $nama, $asalSekolah, $kategoriStatus, $statusLabel, $institusi, $cabang, $bidang, $jabatan, $id]);
                jsonResponse(['ok' => true, 'id' => $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO alumni (no_alumni, tahun_lulus, nama, asal_sekolah, kategori_status, status_label, institusi, cabang, bidang, jabatan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([$noAlumni, $tahunLulus, $nama, $asalSekolah, $kategoriStatus, $statusLabel, $institusi, $cabang, $bidang, $jabatan, date('c')]);
                jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()]);
            }

        case 'alumni_delete':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            $pdo->prepare('DELETE FROM alumni WHERE id = ?')->execute([$id]);
            jsonResponse(['ok' => true]);

        case 'donasi_submit_public':
            $body = getJsonBody();
            $now = new DateTime('now', new DateTimeZone('Asia/Jakarta'));
            $totalRows = (int) $pdo->query('SELECT COUNT(*) FROM donasi')->fetchColumn();
            $noResi = 'MR-DN-' . $now->format('Ymd') . '-' . str_pad((string) ($totalRows + 1), 3, '0', STR_PAD_LEFT);

            $stmt = $pdo->prepare('INSERT INTO donasi (no_resi, nama_donatur, akad, telp, email, pesan, tanggal, waktu, nominal, kanal, status_verifikasi, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                $noResi,
                trim((string) ($body['namaDonatur'] ?? 'Donatur Anonim')),
                trim((string) ($body['akad'] ?? 'Donasi Pendidikan')),
                trim((string) ($body['telp'] ?? '-')),
                trim((string) ($body['email'] ?? '-')),
                trim((string) ($body['pesan'] ?? '-')),
                formatTanggalIndo($now),
                $now->format('H:i') . ' WIB',
                max(1000, (int) ($body['nominal'] ?? 50000)),
                trim((string) ($body['kanal'] ?? 'QRIS')),
                'Menunggu Verifikasi',
                $now->format('c'),
            ]);

            jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId(), 'noResi' => $noResi]);

        case 'donasi_save_manual':
            requireAuth();
            $body = getJsonBody();
            $now = new DateTime('now', new DateTimeZone('Asia/Jakarta'));
            $totalRows = (int) $pdo->query('SELECT COUNT(*) FROM donasi')->fetchColumn();
            $noResi = 'MR-DN-' . $now->format('Ymd') . '-' . str_pad((string) ($totalRows + 1), 3, '0', STR_PAD_LEFT);

            $stmt = $pdo->prepare('INSERT INTO donasi (no_resi, nama_donatur, akad, telp, email, pesan, tanggal, waktu, nominal, kanal, status_verifikasi, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                $noResi,
                trim((string) ($body['namaDonatur'] ?? '')),
                trim((string) ($body['akad'] ?? 'Donasi Pendidikan')),
                '-',
                '-',
                trim((string) ($body['pesan'] ?? '-')),
                formatTanggalIndo($now),
                $now->format('H:i') . ' WIB',
                max(1000, (int) ($body['nominal'] ?? 0)),
                trim((string) ($body['kanal'] ?? 'Tunai Kantor')),
                'Terverifikasi',
                $now->format('c'),
            ]);

            jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId(), 'noResi' => $noResi]);

        case 'donasi_verify':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            $pdo->prepare("UPDATE donasi SET status_verifikasi = 'Terverifikasi' WHERE id = ?")->execute([$id]);
            jsonResponse(['ok' => true]);

        case 'pengeluaran_save':
            $user = requireAuth();
            $body = getJsonBody();
            $stmt = $pdo->prepare('INSERT INTO pengeluaran (keterangan, nominal, tanggal, petugas, created_at) VALUES (?, ?, ?, ?, ?)');
            $stmt->execute([
                trim((string) ($body['keterangan'] ?? '')),
                max(1000, (int) ($body['nominal'] ?? 0)),
                trim((string) ($body['tanggal'] ?? date('Y-m-d'))),
                $user['fullName'],
                date('c'),
            ]);
            jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()]);

        case 'pengeluaran_delete':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            if ($id <= 0) {
                jsonResponse(['ok' => false, 'message' => 'ID pengeluaran tidak valid.'], 400);
            }
            $pdo->prepare('DELETE FROM pengeluaran WHERE id = ?')->execute([$id]);
            jsonResponse(['ok' => true]);

        case 'saldo_kas_reset':
            requireAuth();
            $pdo->beginTransaction();
            try {
                $pdo->exec('DELETE FROM donasi');
                $pdo->exec('DELETE FROM pengeluaran');
                $pdo->prepare("DELETE FROM app_settings WHERE setting_key = 'donasi_seed_disabled'")->execute();
                $pdo->prepare("INSERT INTO app_settings (setting_key, setting_value) VALUES ('donasi_seed_disabled', '1')")->execute();
                $pdo->commit();
                jsonResponse(['ok' => true]);
            } catch (Throwable $resetErr) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $resetErr;
            }

        case 'donasi_export_csv':
            requireAuth();
            $rows = $pdo->query('SELECT no_resi, nama_donatur, akad, tanggal, waktu, nominal, kanal, status_verifikasi FROM donasi ORDER BY id DESC')->fetchAll();
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="laporan-donasi-maranatha-' . date('Y-m-d') . '.csv"');
            $out = fopen('php://output', 'w');
            fputcsv($out, ['No Resi', 'Nama Donatur', 'Program Donasi', 'Tanggal', 'Waktu', 'Nominal', 'Kanal', 'Status Verifikasi']);
            foreach ($rows as $r) {
                fputcsv($out, array_values($r));
            }
            fclose($out);
            exit;

        case 'berita_save':
            requireAuth();
            $body = getJsonBody();
            $id = !empty($body['id']) ? (int) $body['id'] : 0;
            $kategori = trim((string) ($body['kategori'] ?? 'KEGIATAN PANTI'));
            $judul = trim((string) ($body['judul'] ?? ''));
            $ringkasan = trim((string) ($body['ringkasan'] ?? ''));
            $tanggal = trim((string) ($body['tanggal'] ?? formatTanggalIndo(new DateTime('now'))));
            $fotoPath = trim((string) ($body['fotoPath'] ?? ''));

            if ($judul === '' || $ringkasan === '') {
                jsonResponse(['ok' => false, 'message' => 'Judul dan isi berita wajib diisi.'], 400);
            }

            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE berita_homepage SET kategori = ?, judul = ?, ringkasan = ?, tanggal = ?, foto_path = ? WHERE id = ?');
                $stmt->execute([$kategori, $judul, $ringkasan, $tanggal, $fotoPath, $id]);
                jsonResponse(['ok' => true, 'id' => $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO berita_homepage (kategori, judul, ringkasan, tanggal, foto_path, created_at) VALUES (?, ?, ?, ?, ?, ?)');
                $stmt->execute([$kategori, $judul, $ringkasan, $tanggal, $fotoPath, date('c')]);
                jsonResponse(['ok' => true, 'id' => (int) $pdo->lastInsertId()]);
            }

        case 'berita_delete':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            if ($id <= 0) {
                jsonResponse(['ok' => false, 'message' => 'ID berita tidak valid.'], 400);
            }
            $pdo->prepare('DELETE FROM berita_homepage WHERE id = ?')->execute([$id]);
            jsonResponse(['ok' => true]);

        case 'foto_upload':
            requireAuth();
            if (empty($_FILES['foto']) || $_FILES['foto']['error'] !== UPLOAD_ERR_OK) {
                jsonResponse(['ok' => false, 'message' => 'Silakan pilih file foto yang valid untuk diunggah.'], 400);
            }

            $file = $_FILES['foto'];
            if ($file['size'] > 5 * 1024 * 1024) {
                jsonResponse(['ok' => false, 'message' => 'Ukuran foto maksimal 5 MB.'], 400);
            }

            $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            $allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
            if (!in_array($ext, $allowed, true)) {
                jsonResponse(['ok' => false, 'message' => 'Format foto harus JPG, PNG, WEBP, atau GIF.'], 400);
            }

            $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR . 'uploads';
            if (!is_dir($uploadDir)) {
                mkdir($uploadDir, 0775, true);
            }

            $filename = 'foto_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
            $targetPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;
            if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
                jsonResponse(['ok' => false, 'message' => 'Gagal menyimpan file foto di server.'], 500);
            }

            $relativePath = 'assets/uploads/' . $filename;
            $judul = trim((string) ($_POST['judul'] ?? 'Dokumentasi Kegiatan Panti'));
            $kategori = trim((string) ($_POST['kategori'] ?? 'Kegiatan Anak'));
            if ($judul === '') {
                $judul = 'Dokumentasi Kegiatan Panti';
            }

            $stmt = $pdo->prepare('INSERT INTO galeri_foto (judul, kategori, image_path, created_at) VALUES (?, ?, ?, ?)');
            $stmt->execute([$judul, $kategori, $relativePath, date('c')]);
            jsonResponse([
                'ok' => true,
                'id' => (int) $pdo->lastInsertId(),
                'imagePath' => $relativePath,
            ]);

        case 'foto_delete':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            if ($id <= 0) {
                jsonResponse(['ok' => false, 'message' => 'ID foto tidak valid.'], 400);
            }

            $stmt = $pdo->prepare('SELECT image_path FROM galeri_foto WHERE id = ?');
            $stmt->execute([$id]);
            $row = $stmt->fetch();
            if ($row && !empty($row['image_path'])) {
                $fullPath = __DIR__ . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $row['image_path']);
                if (is_file($fullPath) && strpos(realpath($fullPath), realpath(__DIR__ . DIRECTORY_SEPARATOR . 'assets')) === 0) {
                    @unlink($fullPath);
                }
            }

            $pdo->prepare('DELETE FROM galeri_foto WHERE id = ?')->execute([$id]);
            jsonResponse(['ok' => true]);

        case 'donasi_barang_submit':
            $namaPengirim = trim((string) ($_POST['namaPengirim'] ?? ''));
            $emailPengirim = trim((string) ($_POST['emailPengirim'] ?? ''));
            $jenisBarang = trim((string) ($_POST['jenisBarang'] ?? ''));
            $noResi = trim((string) ($_POST['noResi'] ?? ''));

            if ($namaPengirim === '' || $emailPengirim === '' || $jenisBarang === '' || $noResi === '') {
                jsonResponse(['ok' => false, 'message' => 'Nama pengirim, email, jenis barang, dan no resi wajib diisi.'], 400);
            }

            if (!filter_var($emailPengirim, FILTER_VALIDATE_EMAIL)) {
                jsonResponse(['ok' => false, 'message' => 'Format email pengirim tidak valid.'], 400);
            }

            if (empty($_FILES['foto']) || $_FILES['foto']['error'] !== UPLOAD_ERR_OK) {
                jsonResponse(['ok' => false, 'message' => 'Silakan unggah foto barang / bukti resi pengiriman.'], 400);
            }

            $file = $_FILES['foto'];
            if ($file['size'] > 5 * 1024 * 1024) {
                jsonResponse(['ok' => false, 'message' => 'Ukuran gambar maksimal 5 MB.'], 400);
            }

            $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            $allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
            if (!in_array($ext, $allowed, true)) {
                jsonResponse(['ok' => false, 'message' => 'Format gambar harus JPG, PNG, WEBP, atau GIF.'], 400);
            }

            $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR . 'uploads';
            if (!is_dir($uploadDir)) {
                mkdir($uploadDir, 0775, true);
            }

            $filename = 'barang_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
            $targetPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;
            if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
                jsonResponse(['ok' => false, 'message' => 'Gagal menyimpan gambar bukti pengiriman.'], 500);
            }

            $relativePath = 'assets/uploads/' . $filename;
            $now = new DateTime('now');
            $stmt = $pdo->prepare('INSERT INTO donasi_barang (nama_pengirim, email_pengirim, jenis_barang, no_resi, foto_path, tanggal, status_verifikasi, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                $namaPengirim,
                $emailPengirim,
                $jenisBarang,
                $noResi,
                $relativePath,
                formatTanggalIndo($now),
                'Menunggu Verifikasi',
                $now->format('c'),
            ]);

            jsonResponse([
                'ok' => true,
                'id' => (int) $pdo->lastInsertId(),
                'fotoPath' => $relativePath,
            ]);

        case 'donasi_barang_verify':
            requireAuth();
            $body = getJsonBody();
            $id = (int) ($body['id'] ?? 0);
            $pdo->prepare("UPDATE donasi_barang SET status_verifikasi = 'Terverifikasi' WHERE id = ?")->execute([$id]);
            jsonResponse(['ok' => true]);

        case 'donasi_barang_send_receipt':
            requireAuth();
            $id = (int) ($_POST['id'] ?? 0);
            $emailTujuan = trim((string) ($_POST['emailTujuan'] ?? ''));
            $pesanTemplate = trim((string) ($_POST['pesanTemplate'] ?? ''));

            if ($id <= 0 || $emailTujuan === '' || $pesanTemplate === '') {
                jsonResponse(['ok' => false, 'message' => 'Email tujuan dan isi pesan wajib diisi.'], 400);
            }
            if (!filter_var($emailTujuan, FILTER_VALIDATE_EMAIL)) {
                jsonResponse(['ok' => false, 'message' => 'Format email tujuan tidak valid.'], 400);
            }

            $stmtRow = $pdo->prepare('SELECT * FROM donasi_barang WHERE id = ?');
            $stmtRow->execute([$id]);
            $row = $stmtRow->fetch();
            if (!$row) {
                jsonResponse(['ok' => false, 'message' => 'Data donasi barang tidak ditemukan.'], 404);
            }

            $relativePath = (string) ($row['bukti_terima_foto'] ?? '');
            $fullImagePath = '';
            if (!empty($_FILES['foto']) && $_FILES['foto']['error'] === UPLOAD_ERR_OK) {
                $file = $_FILES['foto'];
                if ($file['size'] > 5 * 1024 * 1024) {
                    jsonResponse(['ok' => false, 'message' => 'Ukuran foto bukti maksimal 5 MB.'], 400);
                }
                $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
                $allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
                if (!in_array($ext, $allowed, true)) {
                    jsonResponse(['ok' => false, 'message' => 'Format foto harus JPG, PNG, WEBP, atau GIF.'], 400);
                }
                $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'assets' . DIRECTORY_SEPARATOR . 'uploads';
                if (!is_dir($uploadDir)) {
                    mkdir($uploadDir, 0775, true);
                }
                $filename = 'terima_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
                $targetPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;
                if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
                    jsonResponse(['ok' => false, 'message' => 'Gagal menyimpan foto bukti penerimaan.'], 500);
                }
                $relativePath = 'assets/uploads/' . $filename;
                $fullImagePath = $targetPath;
            } elseif ($relativePath !== '') {
                $fullImagePath = __DIR__ . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
            } else {
                jsonResponse(['ok' => false, 'message' => 'Silakan unggah foto bukti barang sudah diterima.'], 400);
            }

            $sentAt = date('c');
            $upd = $pdo->prepare("UPDATE donasi_barang SET email_pengirim = ?, bukti_terima_foto = ?, catatan_penerimaan = ?, email_terkirim_at = ?, status_verifikasi = 'Terverifikasi' WHERE id = ?");
            $upd->execute([$emailTujuan, $relativePath, $pesanTemplate, $sentAt, $id]);

            // Kirim email MIME multipart (teks + lampiran foto bukti penerimaan)
            $subject = 'Bukti Penerimaan Donasi Barang - Panti Asuhan Maranatha (' . $row['no_resi'] . ')';
            $boundary = '==Maranatha_Multipart_' . md5((string) time());
            $headers = "From: Panti Asuhan Maranatha <info@maranatha.or.id>\r\n";
            $headers .= "Reply-To: info@maranatha.or.id\r\n";
            $headers .= "MIME-Version: 1.0\r\n";
            $headers .= "Content-Type: multipart/mixed; boundary=\"{$boundary}\"\r\n";

            $bodyEmail = "--{$boundary}\r\n";
            $bodyEmail .= "Content-Type: text/plain; charset=UTF-8\r\n";
            $bodyEmail .= "Content-Transfer-Encoding: 8bit\r\n\r\n";
            $bodyEmail .= $pesanTemplate . "\r\n\r\n";

            if ($fullImagePath !== '' && is_file($fullImagePath)) {
                $imgData = chunk_split(base64_encode((string) file_get_contents($fullImagePath)));
                $imgName = basename($fullImagePath);
                $mimeType = function_exists('mime_content_type') ? (mime_content_type($fullImagePath) ?: 'image/jpeg') : 'image/jpeg';
                $bodyEmail .= "--{$boundary}\r\n";
                $bodyEmail .= "Content-Type: {$mimeType}; name=\"{$imgName}\"\r\n";
                $bodyEmail .= "Content-Disposition: attachment; filename=\"{$imgName}\"\r\n";
                $bodyEmail .= "Content-Transfer-Encoding: base64\r\n\r\n";
                $bodyEmail .= $imgData . "\r\n";
            }
            $bodyEmail .= "--{$boundary}--";

            $mailSent = @mail($emailTujuan, $subject, $bodyEmail, $headers);

            jsonResponse([
                'ok' => true,
                'mailSent' => (bool) $mailSent,
                'fotoPath' => $relativePath,
                'emailTujuan' => $emailTujuan,
                'subject' => $subject,
            ]);

        default:
            jsonResponse(['ok' => false, 'message' => 'Aksi API tidak dikenal.'], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['ok' => false, 'message' => 'Kesalahan server database: ' . $e->getMessage()], 500);
}
