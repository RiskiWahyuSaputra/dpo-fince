-- Skema DPO Finance. Dijalankan oleh `npm run db:migrate` (idempoten).

CREATE TABLE IF NOT EXISTS pengguna (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sesi (
  token CHAR(64) PRIMARY KEY,
  pengguna_id INT NOT NULL,
  kedaluwarsa DATETIME NOT NULL,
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
