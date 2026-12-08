// Membuat database, tabel, dan data awal. Aman dijalankan berulang.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import mysql from 'mysql2/promise'
import { config } from './db.ts'
import { hashPassword } from './lib/password.ts'

const conn = await mysql.createConnection({ ...config, database: undefined, multipleStatements: true })
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
await conn.changeUser({ database: config.database })
await conn.query(readFileSync(resolve(import.meta.dirname, 'schema.sql'), 'utf8'))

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
  await conn.query('INSERT INTO pengguna (username, nama, password_hash) VALUES (?, ?, ?)', ['admin', 'Administrator', await hashPassword(pw)])
  console.log(`Pengguna awal dibuat: admin / ${pw} (segera ganti password)`)
}

await conn.end()
console.log(`Migrasi selesai: database ${config.database}`)
