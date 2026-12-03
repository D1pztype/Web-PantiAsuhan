-- Schema Database MySQL untuk Portal SIM Panti Asuhan Al-Hasan Surabaya
CREATE DATABASE IF NOT EXISTS alhasan_sim CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE alhasan_sim;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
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
  id INT AUTO_INCREMENT PRIMARY KEY,
  no_induk VARCHAR(50) NOT NULL UNIQUE,
  nama VARCHAR(150) NOT NULL,
  gender VARCHAR(20) NOT NULL,
  usia INT NOT NULL,
  kelas VARCHAR(40) NOT NULL,
  jenjang VARCHAR(20) NOT NULL,
  asal VARCHAR(120) NOT NULL,
  wali VARCHAR(120) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Mukim Aktif',
  created_at VARCHAR(40) NOT NULL
);

CREATE TABLE IF NOT EXISTS rekam_jejak (
  id INT AUTO_INCREMENT PRIMARY KEY,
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
  id INT AUTO_INCREMENT PRIMARY KEY,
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
  id INT AUTO_INCREMENT PRIMARY KEY,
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
  id INT AUTO_INCREMENT PRIMARY KEY,
  keterangan VARCHAR(255) NOT NULL,
  nominal BIGINT NOT NULL,
  tanggal VARCHAR(30) NOT NULL,
  petugas VARCHAR(120) NOT NULL,
  created_at VARCHAR(40) NOT NULL
);
