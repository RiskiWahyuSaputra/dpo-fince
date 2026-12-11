// Khusus admin: kelola pengguna dan hak akses, riwayat aktivitas, tempat sampah, unduh backup database.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createGzip } from 'node:zlib'
import { Router } from 'express'
import { z } from 'zod'
import { config, exec, one, rows } from '../db.ts'
import { catat } from '../lib/aktivitas.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { hashPassword } from '../lib/password.ts'
import { bersihkanKedaluwarsa, pulihkan, SIMPAN_HARI } from '../lib/sampah.ts'
import { wajibAdmin } from './auth.ts'

export const adminRouter = Router()
adminRouter.use(['/pengguna', '/aktivitas', '/tempat-sampah', '/backup'], wajibAdmin)

// ---------- Pengguna & hak akses ----------
const PERAN = ['admin', 'staf'] as const
const LABEL_PERAN = { admin: 'Admin', staf: 'Staf' }

adminRouter.get('/pengguna', h(async () => rows(
  `SELECT p.id, p.username, p.nama, p.peran, p.aktif, p.dibuat_pada,
     (SELECT MAX(a.waktu) FROM aktivitas a WHERE a.pengguna_id = p.id AND a.aksi = 'login') AS login_terakhir
   FROM pengguna p ORDER BY p.aktif DESC, p.peran, p.nama`)))

const password = z.string().min(8, 'minimal 8 karakter').max(100)
const penggunaBaru = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,50}$/, '3–50 huruf kecil, angka, titik, minus, atau garis bawah'),
  nama: z.string().trim().min(1, 'wajib diisi').max(100),
  peran: z.enum(PERAN),
  password,
})

adminRouter.post('/pengguna', h(async (req) => {
  const d = penggunaBaru.parse(req.body)
  if (await one('SELECT id FROM pengguna WHERE LOWER(username) = ?', [d.username])) throw new HttpError(409, `Username "${d.username}" sudah dipakai.`)
  const r = await exec('INSERT INTO pengguna (username, nama, password_hash, peran) VALUES (?, ?, ?, ?)',
    [d.username, d.nama, await hashPassword(d.password), d.peran])
  await catat(req, 'buat', 'pengguna', r.insertId, `${d.nama} (@${d.username}) sebagai ${LABEL_PERAN[d.peran]}`)
  return { id: r.insertId }
}))

const ubahPengguna = z.object({
  nama: z.string().trim().min(1, 'wajib diisi').max(100),
  peran: z.enum(PERAN),
  aktif: z.boolean(),
  password: password.optional().or(z.literal('')),
})

adminRouter.put('/pengguna/:id', h(async (req) => {
  const id = idParam(req)
  const d = ubahPengguna.parse(req.body)
  const lama = await one<{ username: string; nama: string; peran: string; aktif: number }>('SELECT username, nama, peran, aktif FROM pengguna WHERE id = ?', [id])
  if (!lama) throw new HttpError(404, 'Pengguna tidak ditemukan')
  const diriSendiri = id === req.pengguna!.id
  if (diriSendiri && (d.peran !== 'admin' || !d.aktif)) throw new HttpError(400, 'Anda tidak bisa menurunkan peran atau menonaktifkan akun sendiri.')
  // Harus selalu ada minimal satu admin aktif
  if (lama.peran === 'admin' && lama.aktif && (d.peran !== 'admin' || !d.aktif)) {
    const n = await one<{ n: number }>("SELECT COUNT(*) AS n FROM pengguna WHERE peran = 'admin' AND aktif = 1 AND id <> ?", [id])
    if (!n?.n) throw new HttpError(400, 'Harus ada minimal satu admin aktif.')
  }
  await exec('UPDATE pengguna SET nama = ?, peran = ?, aktif = ? WHERE id = ?', [d.nama, d.peran, d.aktif, id])
  if (d.password) await exec('UPDATE pengguna SET password_hash = ? WHERE id = ?', [await hashPassword(d.password), id])
  // Dinonaktifkan atau password direset: keluarkan dari semua perangkat
  if (!d.aktif || (d.password && !diriSendiri)) await exec('DELETE FROM sesi WHERE pengguna_id = ?', [id])

  const ubah = [
    lama.nama !== d.nama && `nama "${lama.nama}" → "${d.nama}"`,
    lama.peran !== d.peran && `peran ${LABEL_PERAN[lama.peran as 'admin']} → ${LABEL_PERAN[d.peran]}`,
    Boolean(lama.aktif) !== d.aktif && (d.aktif ? 'diaktifkan' : 'dinonaktifkan'),
    d.password && 'password direset',
  ].filter(Boolean).join(', ')
  await catat(req, 'ubah', 'pengguna', id, `@${lama.username}: ${ubah || 'tanpa perubahan'}`)
}))

// ---------- Riwayat aktivitas ----------
adminRouter.get('/aktivitas', h(async (req) => {
  const q = z.object({
    jenis: z.string().max(20).optional(),
    pengguna: z.coerce.number().int().positive().optional(),
    batas: z.coerce.number().int().min(1).max(500).default(200),
  }).parse(req.query)
  const where: string[] = []
  const p: unknown[] = []
  if (q.jenis) { where.push('jenis = ?'); p.push(q.jenis) }
  if (q.pengguna) { where.push('pengguna_id = ?'); p.push(q.pengguna) }
  return rows(`SELECT * FROM aktivitas ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY waktu DESC, id DESC LIMIT ?`, [...p, q.batas])
}))

// ---------- Tempat sampah ----------
adminRouter.get('/tempat-sampah', h(async () => {
  await bersihkanKedaluwarsa()
  return rows(
    `SELECT id, jenis, objek_id, ringkasan, dihapus_oleh, dihapus_pada,
       DATEDIFF(dihapus_pada + INTERVAL ? DAY, NOW()) AS sisa_hari
     FROM tempat_sampah ORDER BY dihapus_pada DESC`, [SIMPAN_HARI])
}))

adminRouter.post('/tempat-sampah/:id/pulihkan', h(async (req) => pulihkan(req, idParam(req))))

adminRouter.delete('/tempat-sampah/:id', h(async (req) => {
  const id = idParam(req)
  const s = await one<{ jenis: string; objek_id: number; ringkasan: string }>('SELECT jenis, objek_id, ringkasan FROM tempat_sampah WHERE id = ?', [id])
  if (!s) throw new HttpError(404, 'Data tidak ada di tempat sampah.')
  await exec('DELETE FROM tempat_sampah WHERE id = ?', [id])
  await catat(req, 'hapus_permanen', s.jenis as 'invoice', s.objek_id, s.ringkasan)
}))

// ---------- Backup database ----------
const PROGRAM_DUMP = ['/usr/bin/mariadb-dump', '/usr/bin/mysqldump', '/usr/local/bin/mysqldump'].find((p) => existsSync(p))

adminRouter.get('/backup/unduh', h(async (req, res) => {
  if (!PROGRAM_DUMP) throw new HttpError(500, 'Program mysqldump tidak ditemukan di server.')
  // Waktu WIB di nama file, mis. backup-dpo_finance-20261211-2221.sql.gz
  const w = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]))
  const stempel = `${w.year}${w.month}${w.day}-${w.hour}${w.minute}`
  const namaFile = `backup-${config.database}-${stempel}.sql.gz`
  // Password lewat variabel lingkungan, bukan argumen (agar tidak terlihat di daftar proses)
  const dump = spawn(PROGRAM_DUMP, [
    '-h', config.host, '-P', String(config.port), '-u', config.user,
    '--single-transaction', '--routines', '--default-character-set=utf8mb4', config.database,
  ], { env: { ...process.env, MYSQL_PWD: config.password } })
  let galat = ''
  dump.stderr.on('data', (b) => { galat += b })
  const selesai = new Promise<number>((ok) => dump.on('close', ok))

  res.setHeader('Content-Type', 'application/gzip')
  res.setHeader('Content-Disposition', `attachment; filename="${namaFile}"`)
  res.setHeader('Cache-Control', 'no-store')
  dump.stdout.pipe(createGzip()).pipe(res)
  const kode = await selesai
  if (kode !== 0) {
    console.error('Backup gagal:', galat)
    res.destroy(new Error('backup gagal')) // unduhan terputus, bukan file rusak yang tampak utuh
    return
  }
  await catat(req, 'unduh_backup', 'sistem', null, namaFile)
}))
