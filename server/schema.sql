-- Skema DPO Finance. Dijalankan oleh `npm run db:migrate` (idempoten).

-- Hak akses: peran berisi daftar izin (JSON). Peran sistem (Admin) selalu memiliki semua izin.
CREATE TABLE IF NOT EXISTS peran (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(50) NOT NULL UNIQUE,
  keterangan VARCHAR(255) NOT NULL DEFAULT '',
  izin TEXT NOT NULL,
  sistem TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pengguna (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(150) NULL UNIQUE,      -- akun Google (Gmail) untuk "Masuk dengan Google"
  password_hash VARCHAR(255) NOT NULL, -- kosong = tidak bisa login dengan password (hanya Google)
  peran_id INT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sesi (
  token CHAR(64) PRIMARY KEY,
  pengguna_id INT NOT NULL,
  kedaluwarsa DATETIME NOT NULL,
  terakhir_aktif DATETIME NULL, -- untuk logout otomatis bila tidak aktif
  FOREIGN KEY (pengguna_id) REFERENCES pengguna(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pengaturan (
  kunci VARCHAR(50) PRIMARY KEY,
  nilai TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Gambar untuk dokumen: kop (latar A4 penuh), ttd (tanda tangan), stempel
CREATE TABLE IF NOT EXISTS berkas (
  kunci VARCHAR(30) PRIMARY KEY,
  mime VARCHAR(50) NOT NULL,
  isi MEDIUMBLOB NOT NULL,
  diubah_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Invoice: 036/DR-FAT/INV/X/2026
CREATE TABLE IF NOT EXISTS invoice (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nomor_urut INT NOT NULL UNIQUE,
  nomor VARCHAR(60) NOT NULL,
  tanggal DATE NOT NULL,
  jatuh_tempo DATE NULL,
  sapaan VARCHAR(20) NOT NULL DEFAULT '',
  nama VARCHAR(150) NOT NULL,
  alamat TEXT NOT NULL,
  lokasi VARCHAR(100) NOT NULL DEFAULT '', -- cabang/kota, dipakai di nama file PDF
  telepon VARCHAR(30) NOT NULL DEFAULT '', -- nomor WhatsApp penerima, tidak dicetak
  ttd_digital TINYINT(1) NOT NULL DEFAULT 1,
  angsuran_kali INT NULL,      -- kasbon: dibayar sekian kali angsuran bulanan (NULL = tidak diangsur)
  angsuran_mulai DATE NULL,    -- jatuh tempo angsuran pertama
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (tanggal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invoice_item (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_id INT NOT NULL,
  urutan INT NOT NULL,
  deskripsi TEXT NOT NULL,
  jumlah BIGINT NOT NULL DEFAULT 0,
  keterangan VARCHAR(255) NOT NULL DEFAULT '',
  FOREIGN KEY (invoice_id) REFERENCES invoice(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Kuitansi: 192/DR-FAT/CRC/X/2026
CREATE TABLE IF NOT EXISTS kuitansi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nomor_urut INT NOT NULL UNIQUE,
  nomor VARCHAR(60) NOT NULL,
  tanggal DATE NOT NULL,
  nama VARCHAR(150) NOT NULL,
  jumlah BIGINT NOT NULL,
  untuk_pembayaran TEXT NOT NULL,
  catatan VARCHAR(255) NOT NULL DEFAULT '',
  invoice_id INT NULL,
  ttd_digital TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (invoice_id) REFERENCES invoice(id) ON DELETE SET NULL,
  INDEX (tanggal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tukar saldo voucher: voucher ditukar uang dipotong admin fee; potongan itu laba
CREATE TABLE IF NOT EXISTS tukar_voucher (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL,
  nama VARCHAR(150) NOT NULL,
  bank VARCHAR(60) NOT NULL,
  no_rekening VARCHAR(40) NOT NULL,
  jumlah BIGINT NOT NULL,           -- nilai saldo voucher
  admin_fee_persen DECIMAL(5,2) NOT NULL,
  laba BIGINT NOT NULL,             -- jumlah x admin fee
  dibayarkan BIGINT NOT NULL,       -- jumlah - laba, yang ditransfer
  catatan VARCHAR(255) NOT NULL DEFAULT '',
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (tanggal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Riwayat aktivitas: siapa membuat / mengubah / menghapus apa dan kapan
-- Pengeluaran dari struk/nota pembelian (dibaca AI atau diisi manual)
CREATE TABLE IF NOT EXISTS pengeluaran (
  id INT AUTO_INCREMENT PRIMARY KEY,
  buku VARCHAR(20) NOT NULL DEFAULT 'lion', -- lion | universal | vacation: buku pengeluaran terpisah
  perjalanan_id INT NULL,             -- vacation: perjalanan (mis. Bandung -> Bali); NULL = belum masuk perjalanan
  tanggal DATE NOT NULL,
  toko VARCHAR(150) NOT NULL,
  kategori VARCHAR(40) NOT NULL,
  metode_bayar VARCHAR(30) NOT NULL DEFAULT '',
  item TEXT NOT NULL,                 -- JSON [{nama, qty, harga, jumlah}]
  diskon BIGINT NOT NULL DEFAULT 0,
  pajak BIGINT NOT NULL DEFAULT 0,    -- pajak + biaya layanan
  total BIGINT NOT NULL,              -- yang benar-benar dibayar
  catatan VARCHAR(255) NOT NULL DEFAULT '',
  sumber VARCHAR(10) NOT NULL DEFAULT 'manual', -- ai | manual
  perlu_cek TINYINT(1) NOT NULL DEFAULT 0,      -- hasil AI yang belum dikonfirmasi
  catatan_ai VARCHAR(255) NOT NULL DEFAULT '',  -- keraguan/peringatan dari pembacaan AI
  dibuat_oleh VARCHAR(100) NOT NULL DEFAULT '',
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (buku, tanggal),
  INDEX perjalanan (perjalanan_id),
  INDEX (tanggal),
  INDEX (kategori)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Perjalanan vacation: pengeluaran vacation dikelompokkan per perjalanan
CREATE TABLE IF NOT EXISTS perjalanan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  asal VARCHAR(100) NOT NULL DEFAULT '',
  tujuan VARCHAR(100) NOT NULL,
  tanggal_mulai DATE NULL,
  tanggal_selesai DATE NULL,
  catatan VARCHAR(255) NOT NULL DEFAULT '',
  dibuat_oleh VARCHAR(100) NOT NULL DEFAULT '',
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pengeluaran_foto (
  pengeluaran_id INT PRIMARY KEY,
  mime VARCHAR(50) NOT NULL,
  isi MEDIUMBLOB NOT NULL,
  FOREIGN KEY (pengeluaran_id) REFERENCES pengeluaran(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS aktivitas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  waktu TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pengguna_id INT NULL,
  pengguna_nama VARCHAR(100) NOT NULL DEFAULT '', -- disimpan agar tetap terbaca walau pengguna dinonaktifkan
  aksi VARCHAR(20) NOT NULL,      -- buat, ubah, hapus, pulihkan, hapus_permanen, login, unduh_backup
  jenis VARCHAR(20) NOT NULL,     -- invoice, kuitansi, tukar_voucher, pengaturan, berkas, pengguna, sistem
  objek_id INT NULL,
  ringkasan VARCHAR(255) NOT NULL DEFAULT '',
  INDEX (waktu),
  INDEX (jenis, objek_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tempat sampah: salinan lengkap data yang dihapus (JSON), bisa dipulihkan selama 30 hari
CREATE TABLE IF NOT EXISTS tempat_sampah (
  id INT AUTO_INCREMENT PRIMARY KEY,
  jenis VARCHAR(20) NOT NULL,     -- invoice, kuitansi, tukar_voucher
  objek_id INT NOT NULL,
  ringkasan VARCHAR(255) NOT NULL DEFAULT '',
  data LONGTEXT NOT NULL,
  dihapus_oleh VARCHAR(100) NOT NULL DEFAULT '',
  dihapus_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (dihapus_pada)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
