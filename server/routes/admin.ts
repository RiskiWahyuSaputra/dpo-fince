// Pengaturan sistem: pengguna, hak akses (peran & izin), keamanan login, riwayat, tempat sampah, unduh backup.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createGzip } from 'node:zlib'
import { Router, type Request } from 'express'
import { z } from 'zod'
import { config, exec, one, rows } from '../db.ts'
import { catat } from '../lib/aktivitas.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { bacaIzin, IZIN, type Izin } from '../lib/izin.ts'
import { hashPassword } from '../lib/password.ts'
import { bersihkanKedaluwarsa, pulihkan, SIMPAN_HARI } from '../lib/sampah.ts'
import { ambilKeamanan, lupakanCacheKeamanan, PILIHAN_DIAM_MENIT } from '../lib/keamanan.ts'
import { bukaKunci, daftarTerkunci } from '../lib/batasLogin.ts'
import { butuh } from './auth.ts'

export const adminRouter = Router()

type Peran = { id: number; nama: string; keterangan: string; izin: string; sistem: number }
const ambilPeran = (id: number) => one<Peran>('SELECT * FROM peran WHERE id = ?', [id])

/** Cegah naik hak akses: pengguna hanya boleh memberi atau mengelola izin yang ia miliki sendiri */
function cekCakupan(req: Request, izin: Izin[], apa: string) {
  const milik = req.pengguna!.izin
  const lebih = izin.filter((x) => !milik.includes(x))
  if (lebih.length) throw new HttpError(403, `Anda tidak bisa ${apa}: itu mencakup ${lebih.length} izin yang Anda sendiri tidak punya.`)
}
const izinPeran = (p: Peran) => bacaIzin(p.izin, p.sistem)

/** Harus selalu ada minimal satu pengguna aktif berperan Admin (sistem) */
async function cekAdminTersisa(kecualiId: number) {
  const n = await one<{ n: number }>(
    'SELECT COUNT(*) AS n FROM pengguna p JOIN peran r ON r.id = p.peran_id WHERE r.sistem = 1 AND p.aktif = 1 AND p.id <> ?', [kecualiId])
  if (!n?.n) throw new HttpError(400, 'Harus ada minimal satu pengguna aktif dengan peran Admin.')
}

// ---------- Pengguna ----------
adminRouter.get('/pengguna', butuh('pengguna.kelola'), h(async () => rows(
  `SELECT p.id, p.username, p.nama, p.email, p.peran_id, r.nama AS peran, r.sistem AS peran_sistem, p.aktif, p.dibuat_pada,
     p.password_hash <> '' AS punya_password,
     (SELECT MAX(a.waktu) FROM aktivitas a WHERE a.pengguna_id = p.id AND a.aksi = 'login') AS login_terakhir
   FROM pengguna p LEFT JOIN peran r ON r.id = p.peran_id ORDER BY p.aktif DESC, r.sistem DESC, p.nama`)))

const password = z.string().min(8, 'minimal 8 karakter').max(100)
const email = z.string().trim().toLowerCase().email('format email tidak valid').max(150)
const dataPengguna = z.object({
  nama: z.string().trim().min(1, 'wajib diisi').max(100),
  email: email.or(z.literal('')).default(''),
  peran_id: z.coerce.number().int().positive('pilih peran'),
  password: password.or(z.literal('')).default(''),
})
const penggunaBaru = dataPengguna.extend({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,50}$/, '3–50 huruf kecil, angka, titik, minus, atau garis bawah'),
})

async function cekEmailBebas(alamat: string, kecualiId = 0) {
  if (alamat && await one('SELECT id FROM pengguna WHERE LOWER(email) = ? AND id <> ?', [alamat, kecualiId])) {
    throw new HttpError(409, `Email ${alamat} sudah dipakai pengguna lain.`)
  }
}

adminRouter.post('/pengguna', butuh('pengguna.kelola'), h(async (req) => {
  const d = penggunaBaru.parse(req.body)
  if (!d.password && !d.email) throw new HttpError(400, 'Isi password, atau email Google agar pengguna bisa masuk lewat Google.')
  const peran = await ambilPeran(d.peran_id)
  if (!peran) throw new HttpError(400, 'Peran tidak ditemukan.')
  cekCakupan(req, izinPeran(peran), `memberi peran ${peran.nama}`)
  if (await one('SELECT id FROM pengguna WHERE LOWER(username) = ?', [d.username])) throw new HttpError(409, `Username "${d.username}" sudah dipakai.`)
  await cekEmailBebas(d.email)
  const r = await exec('INSERT INTO pengguna (username, nama, email, password_hash, peran_id) VALUES (?, ?, ?, ?, ?)',
    [d.username, d.nama, d.email || null, d.password ? await hashPassword(d.password) : '', d.peran_id])
  await catat(req, 'buat', 'pengguna', r.insertId, `${d.nama} (@${d.username}${d.email ? `, ${d.email}` : ''}) sebagai ${peran.nama}`)
  return { id: r.insertId }
}))

adminRouter.put('/pengguna/:id', butuh('pengguna.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = dataPengguna.extend({ aktif: z.boolean(), hapus_password: z.boolean().default(false) }).parse(req.body)
  const lama = await one<{ username: string; nama: string; email: string | null; peran_id: number; aktif: number; password_hash: string }>(
    'SELECT username, nama, email, peran_id, aktif, password_hash FROM pengguna WHERE id = ?', [id])
  if (!lama) throw new HttpError(404, 'Pengguna tidak ditemukan')
  const [peranLama, peranBaru] = await Promise.all([ambilPeran(lama.peran_id), ambilPeran(d.peran_id)])
  if (!peranBaru) throw new HttpError(400, 'Peran tidak ditemukan.')
  // Tidak boleh mengubah pengguna yang hak aksesnya lebih tinggi, atau memberi peran yang lebih tinggi
  if (peranLama) cekCakupan(req, izinPeran(peranLama), `mengubah pengguna berperan ${peranLama.nama}`)
  cekCakupan(req, izinPeran(peranBaru), `memberi peran ${peranBaru.nama}`)
  const diriSendiri = id === req.pengguna!.id
  if (diriSendiri && (d.peran_id !== lama.peran_id || !d.aktif)) throw new HttpError(400, 'Anda tidak bisa mengubah peran atau menonaktifkan akun sendiri.')
  if (peranLama?.sistem && lama.aktif && (!peranBaru.sistem || !d.aktif)) await cekAdminTersisa(id)
  await cekEmailBebas(d.email, id)
  const passwordAkhir = d.password ? 'baru' : d.hapus_password ? '' : lama.password_hash
  if (!passwordAkhir && !d.email) throw new HttpError(400, 'Pengguna tanpa password harus punya email Google agar tetap bisa masuk.')

  await exec('UPDATE pengguna SET nama = ?, email = ?, peran_id = ?, aktif = ? WHERE id = ?', [d.nama, d.email || null, d.peran_id, d.aktif, id])
  if (d.password) await exec('UPDATE pengguna SET password_hash = ? WHERE id = ?', [await hashPassword(d.password), id])
  else if (d.hapus_password) await exec("UPDATE pengguna SET password_hash = '' WHERE id = ?", [id])
  // Dinonaktifkan, password diganti, atau perannya berubah: keluarkan dari semua perangkat
  if (!diriSendiri && (!d.aktif || d.password || d.hapus_password || d.peran_id !== lama.peran_id)) await exec('DELETE FROM sesi WHERE pengguna_id = ?', [id])

  const ubah = [
    lama.nama !== d.nama && `nama "${lama.nama}" → "${d.nama}"`,
    (lama.email ?? '') !== d.email && `email ${lama.email || '-'} → ${d.email || '-'}`,
    lama.peran_id !== d.peran_id && `peran ${peranLama?.nama ?? '-'} → ${peranBaru.nama}`,
    Boolean(lama.aktif) !== d.aktif && (d.aktif ? 'diaktifkan' : 'dinonaktifkan'),
    d.password && 'password direset',
    !d.password && d.hapus_password && 'login password dimatikan (hanya Google)',
  ].filter(Boolean).join(', ')
  await catat(req, 'ubah', 'pengguna', id, `@${lama.username}: ${ubah || 'tanpa perubahan'}`)
}))

// ---------- Hak akses (peran) ----------
adminRouter.get('/peran', butuh('pengguna.kelola', 'hak_akses.kelola'), h(async () => {
  const daftar = await rows<Peran & { jumlah_pengguna: number }>(
    `SELECT r.*, (SELECT COUNT(*) FROM pengguna p WHERE p.peran_id = r.id AND p.aktif = 1) AS jumlah_pengguna
     FROM peran r ORDER BY r.sistem DESC, r.nama`)
  return daftar.map((p) => ({ ...p, sistem: Boolean(p.sistem), izin: izinPeran(p) }))
}))

const dataPeran = z.object({
  nama: z.string().trim().min(2, 'minimal 2 huruf').max(50),
  keterangan: z.string().trim().max(255).default(''),
  izin: z.array(z.enum(IZIN)).max(IZIN.length),
})

async function cekNamaPeran(nama: string, kecualiId = 0) {
  if (await one('SELECT id FROM peran WHERE LOWER(nama) = LOWER(?) AND id <> ?', [nama, kecualiId])) throw new HttpError(409, `Peran "${nama}" sudah ada.`)
}

adminRouter.post('/peran', butuh('hak_akses.kelola'), h(async (req) => {
  const d = dataPeran.parse(req.body)
  cekCakupan(req, d.izin, 'membuat peran')
  await cekNamaPeran(d.nama)
  const r = await exec('INSERT INTO peran (nama, keterangan, izin) VALUES (?, ?, ?)', [d.nama, d.keterangan, JSON.stringify(d.izin)])
  await catat(req, 'buat', 'hak_akses', r.insertId, `Peran ${d.nama}: ${d.izin.length} izin`)
  return { id: r.insertId }
}))

adminRouter.put('/peran/:id', butuh('hak_akses.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = dataPeran.parse(req.body)
  const lama = await ambilPeran(id)
  if (!lama) throw new HttpError(404, 'Peran tidak ditemukan')
  if (lama.sistem) throw new HttpError(400, 'Peran Admin bawaan tidak bisa diubah.')
  cekCakupan(req, izinPeran(lama), `mengubah peran ${lama.nama}`)
  cekCakupan(req, d.izin, 'memberi izin')
  await cekNamaPeran(d.nama, id)
  await exec('UPDATE peran SET nama = ?, keterangan = ?, izin = ? WHERE id = ?', [d.nama, d.keterangan, JSON.stringify(d.izin), id])
  const sebelum = izinPeran(lama)
  const tambah = d.izin.filter((x) => !sebelum.includes(x)), kurang = sebelum.filter((x) => !d.izin.includes(x))
  await catat(req, 'ubah', 'hak_akses', id, `Peran ${lama.nama}${lama.nama !== d.nama ? ` → ${d.nama}` : ''}: ${[
    tambah.length && `+${tambah.join(', +')}`, kurang.length && `-${kurang.join(', -')}`].filter(Boolean).join('; ') || 'tanpa perubahan izin'}`)
}))

adminRouter.delete('/peran/:id', butuh('hak_akses.kelola'), h(async (req) => {
  const id = idParam(req)
  const p = await ambilPeran(id)
  if (!p) throw new HttpError(404, 'Peran tidak ditemukan')
  if (p.sistem) throw new HttpError(400, 'Peran Admin bawaan tidak bisa dihapus.')
  cekCakupan(req, izinPeran(p), `menghapus peran ${p.nama}`)
  const n = await one<{ n: number }>('SELECT COUNT(*) AS n FROM pengguna WHERE peran_id = ?', [id])
  if (n?.n) throw new HttpError(400, `Peran ${p.nama} masih dipakai ${n.n} pengguna. Pindahkan dulu penggunanya ke peran lain.`)
  await exec('DELETE FROM peran WHERE id = ?', [id])
  await catat(req, 'hapus', 'hak_akses', id, `Peran ${p.nama}`)
}))

// ---------- Login yang dikunci karena salah berulang kali ----------
adminRouter.get('/login-terkunci', butuh('pengguna.kelola'), h(async () => daftarTerkunci()))

adminRouter.post('/login-terkunci/buka', butuh('pengguna.kelola'), h(async (req) => {
  const { kunci } = z.object({ kunci: z.string().min(3).max(300) }).parse(req.body)
  if (!bukaKunci(kunci)) throw new HttpError(404, 'Kunci sudah tidak ada (mungkin sudah habis waktunya).')
  await catat(req, 'ubah', 'sistem', null, `Membuka kunci login: ${kunci.split('|').slice(1).join(' · ')}`)
}))

// ---------- Keamanan login ----------
adminRouter.get('/keamanan', butuh('pengguna.kelola'), h(async () => ({ ...(await ambilKeamanan()), pilihan_diam_menit: PILIHAN_DIAM_MENIT })))

adminRouter.put('/keamanan', butuh('pengguna.kelola'), h(async (req) => {
  const d = z.object({
    diam_menit: z.coerce.number().int().refine((n) => PILIHAN_DIAM_MENIT.includes(n), 'pilihan tidak dikenal'),
    password_aktif: z.boolean(),
  }).parse(req.body)
  const lama = await ambilKeamanan()
  if (!d.password_aktif && !process.env.GOOGLE_CLIENT_ID) throw new HttpError(400, 'Login Google belum diatur di server; login password tidak bisa dimatikan.')
  if (!d.password_aktif && !req.pengguna!.email) throw new HttpError(400, 'Isi dulu email Google akun Anda sendiri sebelum mematikan login password, agar Anda tidak terkunci.')
  await exec("INSERT INTO pengaturan (kunci, nilai) VALUES ('sesi_diam_menit', ?), ('login_password_aktif', ?) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)",
    [String(d.diam_menit), d.password_aktif ? '1' : '0'])
  lupakanCacheKeamanan()
  const label = (m: number) => (m ? `${m >= 60 ? `${m / 60} jam` : `${m} menit`}` : 'tidak pernah')
  await catat(req, 'ubah', 'sistem', null, `Keamanan login: logout otomatis ${label(lama.diam_menit)} → ${label(d.diam_menit)}; login password ${d.password_aktif ? 'aktif' : 'dimatikan (hanya Google)'}`)
}))

// ---------- Riwayat aktivitas ----------
adminRouter.get('/aktivitas', butuh('riwayat.lihat'), h(async (req) => {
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
adminRouter.get('/tempat-sampah', butuh('riwayat.lihat', 'sampah.kelola'), h(async () => {
  await bersihkanKedaluwarsa()
  return rows(
    `SELECT id, jenis, objek_id, ringkasan, dihapus_oleh, dihapus_pada,
       DATEDIFF(dihapus_pada + INTERVAL ? DAY, NOW()) AS sisa_hari
     FROM tempat_sampah ORDER BY dihapus_pada DESC`, [SIMPAN_HARI])
}))

adminRouter.post('/tempat-sampah/:id/pulihkan', butuh('sampah.kelola'), h(async (req) => pulihkan(req, idParam(req))))

adminRouter.delete('/tempat-sampah/:id', butuh('sampah.kelola'), h(async (req) => {
  const id = idParam(req)
  const s = await one<{ jenis: string; objek_id: number; ringkasan: string }>('SELECT jenis, objek_id, ringkasan FROM tempat_sampah WHERE id = ?', [id])
  if (!s) throw new HttpError(404, 'Data tidak ada di tempat sampah.')
  await exec('DELETE FROM tempat_sampah WHERE id = ?', [id])
  await catat(req, 'hapus_permanen', s.jenis as 'invoice', s.objek_id, s.ringkasan)
}))

// ---------- Backup database ----------
const PROGRAM_DUMP = ['/usr/bin/mariadb-dump', '/usr/bin/mysqldump', '/usr/local/bin/mysqldump'].find((p) => existsSync(p))

adminRouter.get('/backup/unduh', butuh('backup.unduh'), h(async (req, res) => {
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
