// Perjalanan vacation (mis. Bandung -> Bali): wadah pengeluaran vacation, tampil sebagai kartu.
import { Router } from 'express'
import type { ResultSetHeader } from 'mysql2/promise'
import { z } from 'zod'
import { exec, one, pool, rows } from '../db.ts'
import { catat, rupiah } from '../lib/aktivitas.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { butuh } from './auth.ts'

export const perjalananRouter = Router()

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal YYYY-MM-DD').or(z.literal('')).default('')
const skema = z.object({
  asal: z.string().trim().max(100).default(''),
  tujuan: z.string().trim().min(1, 'wajib diisi').max(100),
  tanggal_mulai: tanggal,
  tanggal_selesai: tanggal,
  catatan: z.string().trim().max(255).default(''),
}).refine((d) => !d.tanggal_mulai || !d.tanggal_selesai || d.tanggal_selesai >= d.tanggal_mulai,
  { message: 'tanggal pulang tidak boleh sebelum tanggal berangkat', path: ['tanggal_selesai'] })
type Data = z.infer<typeof skema>

const nama = (d: { asal: string; tujuan: string }) => (d.asal ? `${d.asal} → ${d.tujuan}` : d.tujuan)
const kolom = (d: Data) => [d.asal, d.tujuan, d.tanggal_mulai || null, d.tanggal_selesai || null, d.catatan]

type Baris = {
  id: number; asal: string; tujuan: string; tanggal_mulai: string | null; tanggal_selesai: string | null; catatan: string
  jumlah: number; total: number; awal: string | null; akhir: string | null
}
const RINGKAS = `SELECT j.id, j.asal, j.tujuan, j.tanggal_mulai, j.tanggal_selesai, j.catatan,
    COUNT(p.id) AS jumlah, COALESCE(SUM(p.total), 0) AS total, MIN(p.tanggal) AS awal, MAX(p.tanggal) AS akhir
  FROM perjalanan j LEFT JOIN pengeluaran p ON p.perjalanan_id = j.id AND p.buku = 'vacation'`
const olah = (b: Baris, kategori: { kategori: string; total: number }[] = []) => ({
  ...b, jumlah: Number(b.jumlah), total: Number(b.total), kategori,
})

// Semua perjalanan (terbaru dulu) + pengeluaran vacation yang belum masuk perjalanan
perjalananRouter.get('/perjalanan', butuh('pengeluaran.lihat'), h(async () => {
  const daftar = await rows<Baris>(`${RINGKAS} GROUP BY j.id
    ORDER BY COALESCE(j.tanggal_mulai, MIN(p.tanggal), DATE(j.dibuat_pada)) DESC, j.id DESC`)
  const kat = await rows<{ perjalanan_id: number; kategori: string; total: number }>(
    `SELECT perjalanan_id, kategori, SUM(total) AS total FROM pengeluaran
     WHERE buku = 'vacation' AND perjalanan_id IS NOT NULL GROUP BY perjalanan_id, kategori ORDER BY total DESC`)
  const lepas = await one<{ jumlah: number; total: number }>(
    `SELECT COUNT(*) AS jumlah, COALESCE(SUM(p.total), 0) AS total FROM pengeluaran p
     LEFT JOIN perjalanan j ON j.id = p.perjalanan_id WHERE p.buku = 'vacation' AND j.id IS NULL`)
  return {
    daftar: daftar.map((b) => olah(b, kat.filter((k) => Number(k.perjalanan_id) === Number(b.id)).map((k) => ({ kategori: k.kategori, total: Number(k.total) })))),
    lepas: { jumlah: Number(lepas?.jumlah ?? 0), total: Number(lepas?.total ?? 0) },
  }
}))

async function ambil(id: number) {
  const b = await one<Baris>(`${RINGKAS} WHERE j.id = ? GROUP BY j.id`, [id])
  if (!b) throw new HttpError(404, 'Perjalanan tidak ditemukan')
  return olah(b)
}

perjalananRouter.get('/perjalanan/:id', butuh('pengeluaran.lihat'), h(async (req) => ambil(idParam(req))))

// Buat perjalanan; bisa sekaligus menampung pengeluaran vacation yang belum masuk perjalanan
perjalananRouter.post('/perjalanan', butuh('pengeluaran.kelola'), h(async (req) => {
  const d = skema.parse(req.body)
  const ambilLepas = (req.body as { ambil_lepas?: unknown }).ambil_lepas === true
  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const [r] = await c.query<ResultSetHeader>(
      'INSERT INTO perjalanan (asal, tujuan, tanggal_mulai, tanggal_selesai, catatan, dibuat_oleh) VALUES (?, ?, ?, ?, ?, ?)',
      [...kolom(d), req.pengguna?.nama ?? ''])
    let dipindah = 0
    if (ambilLepas) {
      const [u] = await c.query<ResultSetHeader>(
        `UPDATE pengeluaran SET perjalanan_id = ?
         WHERE buku = 'vacation' AND (perjalanan_id IS NULL OR perjalanan_id NOT IN (SELECT id FROM perjalanan))`, [r.insertId])
      dipindah = u.affectedRows
    }
    await catat(req, 'buat', 'perjalanan', r.insertId, `Perjalanan ${nama(d)}${dipindah ? ` (${dipindah} pengeluaran dimasukkan)` : ''}`, c)
    await c.commit()
    return { id: r.insertId, dipindah }
  } catch (e) {
    await c.rollback()
    throw e
  } finally {
    c.release()
  }
}))

perjalananRouter.put('/perjalanan/:id', butuh('pengeluaran.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = skema.parse(req.body)
  await ambil(id)
  await exec('UPDATE perjalanan SET asal = ?, tujuan = ?, tanggal_mulai = ?, tanggal_selesai = ?, catatan = ? WHERE id = ?', [...kolom(d), id])
  await catat(req, 'ubah', 'perjalanan', id, `Perjalanan ${nama(d)}`)
}))

// Hanya perjalanan kosong yang bisa dihapus, agar pengeluarannya tidak ikut hilang
perjalananRouter.delete('/perjalanan/:id', butuh('pengeluaran.hapus'), h(async (req) => {
  const id = idParam(req)
  const p = await ambil(id)
  if (p.jumlah > 0) throw new HttpError(409, `Masih ada ${p.jumlah} pengeluaran (${rupiah(p.total)}) di perjalanan ini. Pindahkan atau hapus dulu pengeluarannya.`)
  await exec('DELETE FROM perjalanan WHERE id = ?', [id])
  await catat(req, 'hapus', 'perjalanan', id, `Perjalanan ${nama(p)}`)
}))
