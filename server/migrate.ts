// Membuat database, tabel, dan data awal. Aman dijalankan berulang.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import mysql from 'mysql2/promise'
import { config } from './db.ts'
import { hashPassword } from './lib/password.ts'
import { IZIN_STAF } from './lib/izin.ts'

const conn = await mysql.createConnection({ ...config, database: undefined, multipleStatements: true })
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
await conn.changeUser({ database: config.database })
await conn.query(readFileSync(resolve(import.meta.dirname, 'schema.sql'), 'utf8'))

// Kolom angsuran (kasbon) untuk database yang dibuat sebelum fitur ini
await conn.query('ALTER TABLE invoice ADD COLUMN IF NOT EXISTS angsuran_kali INT NULL AFTER ttd_digital')
await conn.query('ALTER TABLE invoice ADD COLUMN IF NOT EXISTS angsuran_mulai DATE NULL AFTER angsuran_kali')
// Nomor WhatsApp penerima untuk tombol kirim / ingatkan lewat WA
await conn.query("ALTER TABLE invoice ADD COLUMN IF NOT EXISTS telepon VARCHAR(30) NOT NULL DEFAULT '' AFTER lokasi")

// Waktu aktif terakhir sesi, untuk logout otomatis bila tidak aktif
await conn.query('ALTER TABLE sesi ADD COLUMN IF NOT EXISTS terakhir_aktif DATETIME NULL AFTER kedaluwarsa')

// Hak akses: peran bawaan Admin (semua izin) dan Staf; pengguna punya peran_id, email Google, status aktif
await conn.query("INSERT IGNORE INTO peran (nama, keterangan, izin, sistem) VALUES ('Admin', 'Semua akses. Tidak bisa diubah atau dihapus.', '[]', 1)")
await conn.query("INSERT IGNORE INTO peran (nama, keterangan, izin, sistem) VALUES ('Staf', 'Input dan ubah data, tanpa hapus dan pengaturan.', ?, 0)", [JSON.stringify(IZIN_STAF)])
const [[pAdmin]] = await conn.query<mysql.RowDataPacket[]>("SELECT id FROM peran WHERE sistem = 1 ORDER BY id LIMIT 1")
const [[pStaf]] = await conn.query<mysql.RowDataPacket[]>("SELECT id FROM peran WHERE nama = 'Staf'")
await conn.query('ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS email VARCHAR(150) NULL UNIQUE AFTER nama')
await conn.query('ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS peran_id INT NULL AFTER password_hash')
await conn.query('ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS aktif TINYINT(1) NOT NULL DEFAULT 1 AFTER peran_id')
// Dua buku pengeluaran (Lion & Universal); data lama masuk buku Lion
await conn.query("ALTER TABLE pengeluaran ADD COLUMN IF NOT EXISTS buku VARCHAR(20) NOT NULL DEFAULT 'lion' AFTER id")
await conn.query('CREATE INDEX IF NOT EXISTS buku ON pengeluaran (buku, tanggal)')
// Pengeluaran vacation dikelompokkan per perjalanan (tabel perjalanan dibuat di schema.sql)
await conn.query('ALTER TABLE pengeluaran ADD COLUMN IF NOT EXISTS perjalanan_id INT NULL AFTER buku')
await conn.query('CREATE INDEX IF NOT EXISTS perjalanan ON pengeluaran (perjalanan_id)')
// Kolom lama "peran" (teks admin/staf) dipindah ke peran_id lalu dihapus
const [kolomPeran] = await conn.query<mysql.RowDataPacket[]>(
  `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'pengguna' AND COLUMN_NAME = 'peran'`, [config.database])
if (kolomPeran.length) {
  await conn.query("UPDATE pengguna SET peran_id = IF(peran = 'staf', ?, ?) WHERE peran_id IS NULL", [pStaf.id, pAdmin.id])
  await conn.query('ALTER TABLE pengguna DROP COLUMN peran')
}
await conn.query('UPDATE pengguna SET peran_id = ? WHERE peran_id IS NULL', [pAdmin.id])
// Menu Pengeluaran (2026-12): peran Staf bawaan ikut boleh melihat dan mencatat, sekali saja (agar pilihan admin tidak ditimpa)
const [[sudahPengeluaran]] = await conn.query<mysql.RowDataPacket[]>("SELECT 1 AS ada FROM pengaturan WHERE kunci = 'migrasi_izin_pengeluaran'")
if (!sudahPengeluaran) {
  const [[staf]] = await conn.query<mysql.RowDataPacket[]>("SELECT id, izin FROM peran WHERE nama = 'Staf' AND sistem = 0")
  if (staf) {
    const izin = new Set<string>(JSON.parse(staf.izin || '[]'))
    izin.add('pengeluaran.lihat'); izin.add('pengeluaran.kelola')
    await conn.query('UPDATE peran SET izin = ? WHERE id = ?', [JSON.stringify([...izin]), staf.id])
  }
  await conn.query("INSERT INTO pengaturan (kunci, nilai) VALUES ('migrasi_izin_pengeluaran', '1')")
}

// Kolom lama "diskon" pada tukar voucher berganti nama menjadi "admin fee"
const [kolomLama] = await conn.query<mysql.RowDataPacket[]>(
  `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'tukar_voucher' AND COLUMN_NAME = 'diskon_persen'`, [config.database])
if (kolomLama.length) await conn.query('ALTER TABLE tukar_voucher CHANGE diskon_persen admin_fee_persen DECIMAL(5,2) NOT NULL')

// Nilai awal; diubah lewat menu Pengaturan
const pengaturan: Record<string, string> = {
  perusahaan_nama: 'Nama Perusahaan',
  perusahaan_alamat: 'Alamat perusahaan',
  kota_surat: 'Kota',
  rekening_bank: '',
  rekening_nomor: '',
  rekening_nama: '',
  email_finance: '',
  wa_finance: '',
  penandatangan_nama: 'Nama Penanda Tangan',
  penandatangan_jabatan: 'Jabatan',
  penandatangan_nama_kuitansi: '',
  kode_formulir_invoice: '',
  // ruang isi dokumen agar tidak menimpa kop (mm)
  kop_ruang_atas: '55',
  kop_ruang_bawah: '38',
  kop_ruang_samping: '25',
}
for (const [k, v] of Object.entries(pengaturan)) {
  await conn.query('INSERT IGNORE INTO pengaturan (kunci, nilai) VALUES (?, ?)', [k, v])
}

const [admin] = await conn.query<mysql.RowDataPacket[]>('SELECT id FROM pengguna LIMIT 1')
if (admin.length === 0) {
  const pw = process.env.ADMIN_PASSWORD || 'admin12345'
  await conn.query('INSERT INTO pengguna (username, nama, password_hash, peran_id) VALUES (?, ?, ?, ?)', ['admin', 'Administrator', await hashPassword(pw), pAdmin.id])
  console.log(`Pengguna awal dibuat: admin / ${pw} (segera ganti password)`)
}

await conn.end()
console.log(`Migrasi selesai: database ${config.database}`)
