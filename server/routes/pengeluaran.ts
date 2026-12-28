// Pengeluaran: unggah foto struk -> AI (Groq) membaca -> langsung tersimpan dengan tanda "perlu dicek".
// Bisa juga diisi manual. Foto struk disimpan di tabel pengeluaran_foto.
import { Router } from 'express'
import multer from 'multer'
import type { ResultSetHeader } from 'mysql2/promise'
import { z } from 'zod'
import { exec, one, pool, rows } from '../db.ts'
import { catat, rupiah } from '../lib/aktivitas.ts'
import { aiAktif, bacaStruk, BUKU, bukuValid, KATEGORI_BUKU, METODE_BAYAR, type Buku, type ItemStruk } from '../lib/bacaStruk.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { buang } from '../lib/sampah.ts'
import { butuh } from './auth.ts'

export const pengeluaranRouter = Router()

const MIME = ['image/jpeg', 'image/png', 'image/webp']
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } })

const teks = (maks: number) => z.string().trim().max(maks)
const uang = z.coerce.number().int().min(0).max(10_000_000_000)

const skema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal YYYY-MM-DD'),
  toko: teks(150).min(1, 'wajib diisi'),
  kategori: teks(40).min(1, 'wajib diisi'),
  metode_bayar: z.enum(METODE_BAYAR).or(z.literal('')).default(''),
  item: z.array(z.object({
    nama: teks(150).min(1, 'keterangan rincian wajib diisi'),
    jumlah: uang,
  })).max(200).default([]),
  diskon: uang.default(0),
  pajak: uang.default(0),
  total: uang.refine((n) => n > 0, 'harus lebih dari 0'),
  catatan: teks(255).default(''),
  perjalanan_id: z.number().int().positive().nullable().default(null),
})
type Data = z.infer<typeof skema>

const ringkas = (d: { toko: string; kategori: string; total: number }, buku: string) =>
  `${BUKU[buku as Buku] ?? buku}: ${d.toko} · ${d.kategori} · ${rupiah(d.total)}`
/** Buku dari ?buku= atau body; wajib salah satu dari lion / universal / vacation */
function ambilBuku(v: unknown): Buku {
  const b = bukuValid(v)
  if (!b) throw new HttpError(400, 'Buku pengeluaran tidak dikenal')
  return b
}

/** Baris dari DB: item JSON diurai, angka jadi number, foto ditandai */
const KOLOM = `p.id, p.buku, p.perjalanan_id, j.asal AS perjalanan_asal, j.tujuan AS perjalanan_tujuan, p.tanggal, p.toko, p.kategori, p.metode_bayar, p.item, p.diskon, p.pajak, p.total, p.catatan,
  p.sumber, p.perlu_cek, p.catatan_ai, p.dibuat_oleh, p.dibuat_pada, (f.pengeluaran_id IS NOT NULL) AS ada_foto`
type Baris = Record<string, unknown> & { item: string }
const olah = (b: Baris) => ({
  ...b,
  buku: String(b.buku) as Buku, toko: String(b.toko), kategori: String(b.kategori),
  item: (() => { try { return JSON.parse(b.item) as ItemStruk[] } catch { return [] } })(),
  diskon: Number(b.diskon), pajak: Number(b.pajak), total: Number(b.total),
  perlu_cek: Boolean(Number(b.perlu_cek)), ada_foto: Boolean(Number(b.ada_foto)),
  perjalanan_id: b.perjalanan_id == null ? null : Number(b.perjalanan_id),
  perjalanan_asal: String(b.perjalanan_asal ?? ''), perjalanan_tujuan: String(b.perjalanan_tujuan ?? ''),
})
const DARI = 'pengeluaran p LEFT JOIN pengeluaran_foto f ON f.pengeluaran_id = p.id LEFT JOIN perjalanan j ON j.id = p.perjalanan_id'

function filter(q: Record<string, unknown>) {
  const where: string[] = []
  const params: unknown[] = []
  const bulan = typeof q.bulan === 'string' && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : ''
  const cari = typeof q.cari === 'string' ? q.cari.trim() : ''
  where.push('p.buku = ?'); params.push(ambilBuku(q.buku ?? 'lion'))
  // ?perjalanan=ID atau ?perjalanan=lepas (vacation yang belum masuk perjalanan)
  if (q.perjalanan === 'lepas') where.push('j.id IS NULL')
  else if (typeof q.perjalanan === 'string' && /^\d+$/.test(q.perjalanan)) { where.push('p.perjalanan_id = ?'); params.push(Number(q.perjalanan)) }
  if (bulan) { where.push(`DATE_FORMAT(p.tanggal, '%Y-%m') = ?`); params.push(bulan) }
  if (cari) { where.push('(p.toko LIKE ? OR p.item LIKE ? OR p.catatan LIKE ?)'); params.push(...Array(3).fill(`%${cari}%`)) }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params }
}

/** Kategori dipilih dari daftar tetap; data lama boleh mempertahankan kategorinya sendiri */
function cekKategori(k: string, buku: Buku, lama?: string) {
  if (KATEGORI_BUKU[buku].includes(k) || k === lama) return
  throw new HttpError(400, 'Kategori: pilih dari daftar')
}

pengeluaranRouter.get('/pengeluaran/status', butuh('pengeluaran.lihat'), h(async (req) => ({
  ai: aiAktif(), kategori: KATEGORI_BUKU[ambilBuku(req.query.buku ?? 'lion')], metode_bayar: METODE_BAYAR,
})))

pengeluaranRouter.get('/pengeluaran', butuh('pengeluaran.lihat'), h(async (req) => {
  const f = filter(req.query)
  const r = await rows<Baris>(
    `SELECT ${KOLOM} FROM ${DARI} ${f.sql}
     ORDER BY p.tanggal DESC, p.id DESC`, f.params)
  return r.map(olah)
}))

async function ambil(id: number) {
  const b = await one<Baris>(`SELECT ${KOLOM} FROM ${DARI} WHERE p.id = ?`, [id])
  if (!b) throw new HttpError(404, 'Data pengeluaran tidak ditemukan')
  return olah(b)
}

pengeluaranRouter.get('/pengeluaran/:id', butuh('pengeluaran.lihat'), h(async (req) => ambil(idParam(req))))

pengeluaranRouter.get('/pengeluaran/:id/foto', butuh('pengeluaran.lihat'), h(async (req, res) => {
  const f = await one<{ mime: string; isi: Buffer }>('SELECT mime, isi FROM pengeluaran_foto WHERE pengeluaran_id = ?', [idParam(req)])
  if (!f) throw new HttpError(404, 'Tidak ada foto struk')
  res.setHeader('Content-Type', f.mime)
  res.setHeader('Cache-Control', 'private, max-age=86400')
  res.end(f.isi)
}))

function cekFoto(file: Express.Multer.File | undefined) {
  if (!file) throw new HttpError(400, 'Pilih foto struk dulu.')
  if (!MIME.includes(file.mimetype)) throw new HttpError(400, 'Foto harus JPG, PNG, atau WEBP.')
  return file
}

/** Struk lain dengan tanggal dan total sama: kemungkinan foto yang sama diunggah dua kali */
async function cariKembar(buku: Buku, tanggal: string, total: number, kecuali = 0) {
  return one<{ id: number; toko: string }>(
    'SELECT id, toko FROM pengeluaran WHERE buku = ? AND tanggal = ? AND total = ? AND id <> ? ORDER BY id LIMIT 1', [buku, tanggal, total, kecuali])
}

// Unggah foto -> AI membaca -> langsung disimpan (perlu dicek)
pengeluaranRouter.post('/pengeluaran/scan', butuh('pengeluaran.kelola'), upload.single('foto'), h(async (req) => {
  const buku = ambilBuku(req.query.buku)
  const foto = cekFoto(req.file)
  const hasil = await bacaStruk(foto.buffer, foto.mimetype, KATEGORI_BUKU[buku])
  const kembar = await cariKembar(buku, hasil.tanggal, hasil.total)
  const catatanAi = [kembar && `mungkin sama dengan struk ${kembar.toko} yang sudah ada`, hasil.catatan_ai].filter(Boolean).join('; ').slice(0, 255)

  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const [r] = await c.query<ResultSetHeader>(
      `INSERT INTO pengeluaran (buku, tanggal, toko, kategori, metode_bayar, item, diskon, pajak, total, sumber, perlu_cek, catatan_ai, dibuat_oleh)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ai', 1, ?, ?)`,
      [buku, hasil.tanggal, hasil.toko, hasil.kategori, hasil.metode_bayar, JSON.stringify(hasil.item), 0, 0, hasil.total,
        catatanAi, req.pengguna?.nama ?? ''])
    await c.query('INSERT INTO pengeluaran_foto (pengeluaran_id, mime, isi) VALUES (?, ?, ?)', [r.insertId, foto.mimetype, foto.buffer])
    await catat(req, 'buat', 'pengeluaran', r.insertId, `${ringkas(hasil, buku)} (dibaca AI)`, c)
    await c.commit()
    return { ...(await ambil(r.insertId)), kembar_id: kembar?.id ?? null }
  } catch (e) {
    await c.rollback()
    throw e
  } finally {
    c.release()
  }
}))

/** Perjalanan hanya untuk buku vacation dan harus ada */
async function cekPerjalanan(d: Data, buku: Buku) {
  if (buku !== 'vacation') return null
  if (d.perjalanan_id == null) return null
  if (!(await one('SELECT id FROM perjalanan WHERE id = ?', [d.perjalanan_id]))) throw new HttpError(400, 'Perjalanan tidak ditemukan, pilih lagi')
  return d.perjalanan_id
}

const kolom = (d: Data) => [d.tanggal, d.toko, d.kategori, d.metode_bayar, JSON.stringify(d.item), d.diskon, d.pajak, d.total, d.catatan]

pengeluaranRouter.post('/pengeluaran', butuh('pengeluaran.kelola'), h(async (req) => {
  const d = skema.parse(req.body)
  const buku = ambilBuku((req.body as { buku?: unknown }).buku)
  cekKategori(d.kategori, buku)
  const perjalanan = await cekPerjalanan(d, buku)
  const [r] = await pool.query<ResultSetHeader>(
    `INSERT INTO pengeluaran (buku, perjalanan_id, tanggal, toko, kategori, metode_bayar, item, diskon, pajak, total, catatan, sumber, perlu_cek, dibuat_oleh)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 0, ?)`, [buku, perjalanan, ...kolom(d), req.pengguna?.nama ?? ''])
  await catat(req, 'buat', 'pengeluaran', r.insertId, ringkas(d, buku))
  return { id: r.insertId }
}))

// Simpan perubahan; sekaligus menandai hasil AI sudah dicek
pengeluaranRouter.put('/pengeluaran/:id', butuh('pengeluaran.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = skema.parse(req.body)
  const lama = await ambil(id)
  cekKategori(d.kategori, lama.buku, lama.kategori)
  const perjalanan = await cekPerjalanan(d, lama.buku)
  await pool.query(
    `UPDATE pengeluaran SET tanggal = ?, toko = ?, kategori = ?, metode_bayar = ?, item = ?, diskon = ?, pajak = ?, total = ?, catatan = ?,
       perjalanan_id = ?, perlu_cek = 0, catatan_ai = '' WHERE id = ?`, [...kolom(d), perjalanan, id])
  await catat(req, 'ubah', 'pengeluaran', id, `${ringkas(d, lama.buku)}${lama.perlu_cek ? ' (hasil AI dicek)' : ''}`)
}))

// Ganti / tambah foto struk
pengeluaranRouter.put('/pengeluaran/:id/foto', butuh('pengeluaran.kelola'), upload.single('foto'), h(async (req) => {
  const id = idParam(req)
  const foto = cekFoto(req.file)
  const p = await ambil(id)
  await exec('INSERT INTO pengeluaran_foto (pengeluaran_id, mime, isi) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE mime = VALUES(mime), isi = VALUES(isi)',
    [id, foto.mimetype, foto.buffer])
  await catat(req, 'ubah', 'pengeluaran', id, `${ringkas(p, p.buku)}: foto struk diganti`)
}))

pengeluaranRouter.delete('/pengeluaran/:id', butuh('pengeluaran.hapus'), h(async (req) => buang(req, 'pengeluaran', idParam(req))))
