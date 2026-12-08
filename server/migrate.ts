// Membuat database, tabel, dan data awal. Aman dijalankan berulang.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import mysql from 'mysql2/promise'
import { config } from './db.ts'
import { hashPassword } from './lib/password.ts'
import { templateDefault } from './template-default.ts'

const conn = await mysql.createConnection({ ...config, database: undefined, multipleStatements: true })
await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
await conn.changeUser({ database: config.database })
await conn.query(readFileSync(resolve(import.meta.dirname, 'schema.sql'), 'utf8'))

const pengaturan: Record<string, string> = {
  perusahaan_nama: 'Nama Perusahaan',
  perusahaan_alamat: 'Alamat perusahaan',
  perusahaan_kontak: 'Telepon / email',
  penandatangan_nama: 'Nama Penanda Tangan',
  penandatangan_jabatan: 'Direktur',
  kota_surat: 'Bandung',
  merek: 'Nama Merek',
  rekening_bank: '',
  rekening_nomor: '',
  rekening_nama: '',
  kode_nomor: 'DR-BDV',
  nomor_awal: '1',
}
for (const [k, v] of Object.entries(pengaturan)) {
  await conn.query('INSERT IGNORE INTO pengaturan (kunci, nilai) VALUES (?, ?)', [k, v])
}

// Harga paket dari spreadsheet ADM BIZDEV (nilai 100%, sewa ruko, renovasi)
const paket: [string, number, number, number][] = [
  ['PRIO', 888_000_000, 120_000_000, 100_000_000],
  ['POINT', 595_000_000, 82_500_000, 90_000_000],
]
for (const p of paket) {
  await conn.query('INSERT IGNORE INTO paket (kode, harga_penuh, biaya_sewa_ruko, biaya_renovasi) VALUES (?, ?, ?, ?)', p)
}

for (const t of templateDefault) {
  await conn.query('INSERT IGNORE INTO template_dokumen (jenis, judul, isi) VALUES (?, ?, ?)', [t.jenis, t.judul, t.isi])
}

const [admin] = await conn.query<mysql.RowDataPacket[]>('SELECT id FROM pengguna LIMIT 1')
if (admin.length === 0) {
  const pw = process.env.ADMIN_PASSWORD || 'admin12345'
  await conn.query('INSERT INTO pengguna (username, nama, password_hash) VALUES (?, ?, ?)', ['admin', 'Administrator', await hashPassword(pw)])
  console.log(`Pengguna awal dibuat: admin / ${pw} (segera ganti password)`)
}

await conn.end()
console.log(`Migrasi selesai: database ${config.database}`)
