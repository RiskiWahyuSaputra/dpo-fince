import { Router } from 'express'
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { z } from 'zod'
import { exec, one, pool, rows } from '../db.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { semuaNomor } from '../lib/nomor.ts'
import { ambilPengaturan } from './master.ts'

export const kemitraanRouter = Router()

const teks = (max: number) => z.string().trim().max(max).default('')
const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')

export const mitraSchema = z.object({
  nama: z.string().trim().min(1, 'wajib diisi').max(150),
  nik: z.string().trim().max(20).regex(/^\d*$/, 'hanya angka').default(''),
  ttl: teks(100),
  alamat: teks(255),
  rt_rw: teks(20),
  desa: teks(100),
  kecamatan: teks(100),
  kab_kota: teks(100),
  provinsi: teks(100),
  pekerjaan: teks(100),
  norek: teks(40),
  bank: teks(50),
  atas_nama: teks(150),
})
export type MitraInput = z.infer<typeof mitraSchema>

const kemitraanSchema = z.object({
  tanggal,
  mitra: mitraSchema,
  paket_id: z.coerce.number().int().positive().nullable().default(null),
  cabang_id: z.coerce.number().int().positive().nullable().default(null),
  persen: z.coerce.number().min(0).max(100),
  // kosong/0 = dihitung otomatis dari paket
  nilai_kepemilikan: z.coerce.number().int().min(0).nullable().default(null),
  biaya_sewa_ruko: z.coerce.number().int().min(0).nullable().default(null),
  biaya_renovasi: z.coerce.number().int().min(0).nullable().default(null),
  link_fppk: teks(500),
  link_mou: teks(500),
  // hanya saat ubah: nomor boleh dikoreksi manual
  no_fppk: z.string().trim().max(60).optional(),
  no_mou: z.string().trim().max(60).optional(),
  no_pemberitahuan: z.string().trim().max(60).optional(),
})

const MITRA_KOLOM = ['nama', 'nik', 'ttl', 'alamat', 'rt_rw', 'desa', 'kecamatan', 'kab_kota', 'provinsi', 'pekerjaan', 'norek', 'bank', 'atas_nama'] as const

/** Simpan mitra: NIK sama = orang yang sama, datanya diperbarui. Tanpa NIK selalu dibuat baru. */
export async function simpanMitra(conn: PoolConnection, m: MitraInput): Promise<number> {
  const nilai = MITRA_KOLOM.map((k) => (k === 'nik' ? m.nik || null : m[k]))
  if (m.nik) {
    const [ada] = await conn.query<RowDataPacket[]>('SELECT id FROM mitra WHERE nik = ?', [m.nik])
    if (ada.length) {
      await conn.query(`UPDATE mitra SET ${MITRA_KOLOM.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...nilai, ada[0].id])
      return ada[0].id
    }
  }
  const [r] = await conn.query<ResultSetHeader>(
    `INSERT INTO mitra (${MITRA_KOLOM.join(', ')}) VALUES (${MITRA_KOLOM.map(() => '?').join(', ')})`, nilai)
  return r.insertId
}

/** Lengkapi nilai otomatis dari paket bila tidak diisi */
async function hitungNilai(d: z.infer<typeof kemitraanSchema>) {
  const p = d.paket_id
    ? await one<{ harga_penuh: number; biaya_sewa_ruko: number; biaya_renovasi: number }>('SELECT * FROM paket WHERE id = ?', [d.paket_id])
    : undefined
  return {
    nilai_kepemilikan: d.nilai_kepemilikan || Math.round(((p?.harga_penuh ?? 0) * d.persen) / 100),
    biaya_sewa_ruko: d.biaya_sewa_ruko ?? p?.biaya_sewa_ruko ?? 0,
    biaya_renovasi: d.biaya_renovasi ?? p?.biaya_renovasi ?? 0,
  }
}

export async function nomorUrutBerikut(conn?: PoolConnection) {
  const q = 'SELECT COALESCE(MAX(nomor_urut), 0) AS maks FROM kemitraan' + (conn ? ' FOR UPDATE' : '')
  const [r] = conn ? await conn.query<RowDataPacket[]>(q) : await pool.query<RowDataPacket[]>(q)
  const set = await ambilPengaturan()
  return { urut: Math.max(Number(r[0].maks) + 1, Number(set.nomor_awal) || 1), kode: set.kode_nomor || 'DR-BDV' }
}

export const SELECT_KEMITRAAN = `
  SELECT k.*, m.nama, m.nik, m.ttl, m.alamat, m.rt_rw, m.desa, m.kecamatan, m.kab_kota, m.provinsi, m.pekerjaan,
         m.norek, m.bank, m.atas_nama, p.kode AS paket, p.harga_penuh, c.kode_drm, c.nama AS cabang
  FROM kemitraan k
  JOIN mitra m ON m.id = k.mitra_id
  LEFT JOIN paket p ON p.id = k.paket_id
  LEFT JOIN cabang c ON c.id = k.cabang_id`

kemitraanRouter.get('/kemitraan', h(async (req) => {
  const q = z.object({
    bulan: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    cabang_id: z.coerce.number().int().positive().optional(),
    cari: z.string().trim().optional(),
  }).parse(req.query)
  const where: string[] = []
  const params: unknown[] = []
  if (q.bulan) { where.push("DATE_FORMAT(k.tanggal, '%Y-%m') = ?"); params.push(q.bulan) }
  if (q.cabang_id) { where.push('k.cabang_id = ?'); params.push(q.cabang_id) }
  if (q.cari) {
    where.push('(m.nama LIKE ? OR m.nik LIKE ? OR k.no_fppk LIKE ? OR k.no_mou LIKE ?)')
    params.push(...Array(4).fill(`%${q.cari}%`))
  }
  return rows(`${SELECT_KEMITRAAN} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY k.nomor_urut DESC`, params)
}))

kemitraanRouter.get('/kemitraan/nomor-berikut', h(async (req) => {
  const tgl = tanggal.parse(req.query.tanggal)
  const { urut, kode } = await nomorUrutBerikut()
  return { nomor_urut: urut, ...semuaNomor(urut, tgl, kode) }
}))

kemitraanRouter.get('/kemitraan/:id', h(async (req) => {
  const k = await one(`${SELECT_KEMITRAAN} WHERE k.id = ?`, [idParam(req)])
  if (!k) throw new HttpError(404, 'Data kemitraan tidak ditemukan')
  return k
}))

kemitraanRouter.post('/kemitraan', h(async (req) => {
  const d = kemitraanSchema.parse(req.body)
  const nilai = await hitungNilai(d)
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const mitraId = await simpanMitra(conn, d.mitra)
    const { urut, kode } = await nomorUrutBerikut(conn)
    const nomor = semuaNomor(urut, d.tanggal, kode)
    const [r] = await conn.query<ResultSetHeader>(
      `INSERT INTO kemitraan (nomor_urut, tanggal, no_fppk, no_mou, no_pemberitahuan, mitra_id, paket_id, cabang_id, persen,
        nilai_kepemilikan, biaya_sewa_ruko, biaya_renovasi, link_fppk, link_mou)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [urut, d.tanggal, nomor.no_fppk, nomor.no_mou, nomor.no_pemberitahuan, mitraId, d.paket_id, d.cabang_id, d.persen,
        nilai.nilai_kepemilikan, nilai.biaya_sewa_ruko, nilai.biaya_renovasi, d.link_fppk, d.link_mou])
    await conn.commit()
    return { id: r.insertId, ...nomor }
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}))

kemitraanRouter.put('/kemitraan/:id', h(async (req) => {
  const id = idParam(req)
  const d = kemitraanSchema.parse(req.body)
  const lama = await one<{ mitra_id: number; no_fppk: string; no_mou: string; no_pemberitahuan: string }>(
    'SELECT mitra_id, no_fppk, no_mou, no_pemberitahuan FROM kemitraan WHERE id = ?', [id])
  if (!lama) throw new HttpError(404, 'Data kemitraan tidak ditemukan')
  const nilai = await hitungNilai(d)
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    // Mitra yang sudah terhubung diperbarui langsung (NIK bisa dikoreksi)
    await conn.query(`UPDATE mitra SET ${MITRA_KOLOM.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`,
      [...MITRA_KOLOM.map((k) => (k === 'nik' ? d.mitra.nik || null : d.mitra[k])), lama.mitra_id])
    await conn.query(
      `UPDATE kemitraan SET tanggal = ?, no_fppk = ?, no_mou = ?, no_pemberitahuan = ?, paket_id = ?, cabang_id = ?, persen = ?,
        nilai_kepemilikan = ?, biaya_sewa_ruko = ?, biaya_renovasi = ?, link_fppk = ?, link_mou = ? WHERE id = ?`,
      [d.tanggal, d.no_fppk || lama.no_fppk, d.no_mou || lama.no_mou, d.no_pemberitahuan ?? lama.no_pemberitahuan,
        d.paket_id, d.cabang_id, d.persen, nilai.nilai_kepemilikan, nilai.biaya_sewa_ruko, nilai.biaya_renovasi,
        d.link_fppk, d.link_mou, id])
    await conn.commit()
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}))

kemitraanRouter.delete('/kemitraan/:id', h(async (req) => {
  const r = await exec('DELETE FROM kemitraan WHERE id = ?', [idParam(req)])
  if (!r.affectedRows) throw new HttpError(404, 'Data kemitraan tidak ditemukan')
}))

// Cari mitra yang sudah ada (isi otomatis form dari NIK)
kemitraanRouter.get('/mitra', h(async (req) => {
  const { nik, cari } = z.object({ nik: z.string().optional(), cari: z.string().optional() }).parse(req.query)
  if (nik) return rows('SELECT * FROM mitra WHERE nik = ?', [nik])
  return rows('SELECT * FROM mitra WHERE nama LIKE ? ORDER BY nama LIMIT 20', [`%${cari ?? ''}%`])
}))
