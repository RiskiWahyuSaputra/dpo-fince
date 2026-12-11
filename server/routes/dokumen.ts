// Invoice dan kuitansi: nomor otomatis mengikuti data, format 001/F/INV/XII/2026 dan 001/F/KUI/XII/2026.
import { Router } from 'express'
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { z } from 'zod'
import { one, pool, rows } from '../db.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { formatNomor, urutBerikut } from '../lib/nomor.ts'
import { catat, rupiah } from '../lib/aktivitas.ts'
import { buang } from '../lib/sampah.ts'
import { butuh, punya } from './auth.ts'

export const dokumenRouter = Router()

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal YYYY-MM-DD')
const teks = (maks: number) => z.string().trim().max(maks)

const JENIS = { invoice: 'INV', kuitansi: 'KUI' } as const

async function dalamTransaksi<T>(fn: (c: PoolConnection) => Promise<T>) {
  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const hasil = await fn(c)
    await c.commit()
    return hasil
  } catch (e) {
    await c.rollback()
    throw e
  } finally {
    c.release()
  }
}

/** Dokumen baru memakai nomor berikutnya; dokumen yang diubah mempertahankan nomor urutnya. */
async function nomorDokumen(c: PoolConnection, tabel: keyof typeof JENIS, tgl: string, urutTetap?: number) {
  const urut = urutTetap || (await urutBerikut(c, tabel))
  return { urut, nomor: formatNomor(urut, tgl, JENIS[tabel]) }
}

dokumenRouter.get('/nomor-berikut/:jenis', h(async (req) => {
  const jenis = req.params.jenis
  if (jenis !== 'invoice' && jenis !== 'kuitansi') throw new HttpError(404, 'Jenis tidak dikenal')
  if (!punya(req, jenis === 'invoice' ? 'invoice.kelola' : 'kuitansi.kelola')) throw new HttpError(403, 'Anda tidak memiliki hak akses untuk ini.')
  const tgl = tanggal.parse(req.query.tanggal ?? new Date().toISOString().slice(0, 10))
  const c = await pool.getConnection()
  try {
    return await nomorDokumen(c, jenis, tgl)
  } finally {
    c.release()
  }
}))

// ---------- Invoice ----------

const itemSchema = z.object({
  deskripsi: teks(2000).min(1, 'wajib diisi'),
  jumlah: z.coerce.number().int().min(0),
  keterangan: teks(255).default(''),
})
const invoiceSchema = z.object({
  tanggal,
  jatuh_tempo: tanggal.nullable().optional(),
  sapaan: teks(20).default(''),
  nama: teks(150).min(1, 'wajib diisi'),
  alamat: teks(1000).default(''),
  lokasi: teks(100).default(''),
  telepon: teks(30).regex(/^[0-9+\-\s()]*$/, 'hanya angka, spasi, +, -').default(''),
  ttd_digital: z.boolean().default(true),
  item: z.array(itemSchema).min(1, 'minimal satu baris').max(30),
  // Kasbon: jumlah angsuran bulanan dan jatuh tempo angsuran pertama; null = dibayar sekaligus
  angsuran_kali: z.coerce.number().int().min(2, 'minimal 2 kali').max(60, 'maksimal 60 kali').nullable().optional(),
  angsuran_mulai: tanggal.nullable().optional(),
}).refine((d) => !d.angsuran_kali || d.angsuran_mulai, { message: 'tanggal angsuran pertama wajib diisi', path: ['angsuran_mulai'] })

const angsuran = (d: z.infer<typeof invoiceSchema>) =>
  d.angsuran_kali ? [d.angsuran_kali, d.angsuran_mulai] : [null, null]

const SELECT_INVOICE = `
  SELECT i.*, COALESCE(t.total, 0) AS total, COALESCE(k.dibayar, 0) AS dibayar
  FROM invoice i
  LEFT JOIN (SELECT invoice_id, SUM(jumlah) AS total FROM invoice_item GROUP BY invoice_id) t ON t.invoice_id = i.id
  LEFT JOIN (SELECT invoice_id, SUM(jumlah) AS dibayar FROM kuitansi WHERE invoice_id IS NOT NULL GROUP BY invoice_id) k ON k.invoice_id = i.id`

function filterDaftar(q: Record<string, unknown>, alias: string, kolomCari: string[]) {
  const where: string[] = []
  const params: unknown[] = []
  if (typeof q.bulan === 'string' && /^\d{4}-\d{2}$/.test(q.bulan)) {
    where.push(`DATE_FORMAT(${alias}.tanggal, '%Y-%m') = ?`)
    params.push(q.bulan)
  }
  if (typeof q.cari === 'string' && q.cari.trim()) {
    where.push(`(${kolomCari.map((k) => `${alias}.${k} LIKE ?`).join(' OR ')})`)
    kolomCari.forEach(() => params.push(`%${String(q.cari).trim()}%`))
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params }
}

dokumenRouter.get('/invoice', butuh('invoice.lihat', 'kuitansi.kelola'), h(async (req) => {
  const f = filterDaftar(req.query, 'i', ['nama', 'nomor', 'lokasi'])
  return rows(`${SELECT_INVOICE} ${f.sql} ORDER BY i.tanggal DESC, i.nomor_urut DESC`, f.params)
}))

async function ambilInvoice(id: number) {
  const inv = await one(`${SELECT_INVOICE} WHERE i.id = ?`, [id])
  if (!inv) throw new HttpError(404, 'Invoice tidak ditemukan')
  const item = await rows('SELECT deskripsi, jumlah, keterangan FROM invoice_item WHERE invoice_id = ? ORDER BY urutan', [id])
  const kuitansi = await rows('SELECT id, nomor, tanggal, jumlah FROM kuitansi WHERE invoice_id = ? ORDER BY tanggal, nomor_urut', [id])
  return { ...inv, ttd_digital: Boolean(inv.ttd_digital), item, kuitansi }
}

dokumenRouter.get('/invoice/:id', butuh('invoice.lihat', 'kuitansi.kelola'), h(async (req) => ambilInvoice(idParam(req))))

async function simpanItem(c: PoolConnection, id: number, item: z.infer<typeof itemSchema>[]) {
  await c.query('DELETE FROM invoice_item WHERE invoice_id = ?', [id])
  for (const [i, it] of item.entries()) {
    await c.query('INSERT INTO invoice_item (invoice_id, urutan, deskripsi, jumlah, keterangan) VALUES (?, ?, ?, ?, ?)',
      [id, i, it.deskripsi, it.jumlah, it.keterangan])
  }
}

dokumenRouter.post('/invoice', butuh('invoice.kelola'), h(async (req) => {
  const d = invoiceSchema.parse(req.body)
  const id = await dalamTransaksi(async (c) => {
    const n = await nomorDokumen(c, 'invoice', d.tanggal)
    const [r] = await c.query<ResultSetHeader>(
      `INSERT INTO invoice (nomor_urut, nomor, tanggal, jatuh_tempo, sapaan, nama, alamat, lokasi, telepon, ttd_digital, angsuran_kali, angsuran_mulai)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [n.urut, n.nomor, d.tanggal, d.jatuh_tempo ?? null, d.sapaan, d.nama, d.alamat, d.lokasi, d.telepon, d.ttd_digital, ...angsuran(d)])
    await simpanItem(c, r.insertId, d.item)
    await catat(req, 'buat', 'invoice', r.insertId, `${n.nomor} · ${d.nama} · ${rupiah(d.item.reduce((s, it) => s + it.jumlah, 0))}`, c)
    return r.insertId
  })
  return { id }
}))

dokumenRouter.put('/invoice/:id', butuh('invoice.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = invoiceSchema.parse(req.body)
  await dalamTransaksi(async (c) => {
    const [lama] = await c.query<RowDataPacket[]>('SELECT nomor_urut FROM invoice WHERE id = ? FOR UPDATE', [id])
    if (!lama.length) throw new HttpError(404, 'Invoice tidak ditemukan')
    const n = await nomorDokumen(c, 'invoice', d.tanggal, lama[0].nomor_urut)
    await c.query(
      `UPDATE invoice SET nomor_urut = ?, nomor = ?, tanggal = ?, jatuh_tempo = ?, sapaan = ?, nama = ?, alamat = ?, lokasi = ?, telepon = ?, ttd_digital = ?,
         angsuran_kali = ?, angsuran_mulai = ?
       WHERE id = ?`,
      [n.urut, n.nomor, d.tanggal, d.jatuh_tempo ?? null, d.sapaan, d.nama, d.alamat, d.lokasi, d.telepon, d.ttd_digital, ...angsuran(d), id])
    await simpanItem(c, id, d.item)
    await catat(req, 'ubah', 'invoice', id, `${n.nomor} · ${d.nama} · ${rupiah(d.item.reduce((s, it) => s + it.jumlah, 0))}`, c)
  })
}))

dokumenRouter.delete('/invoice/:id', butuh('invoice.hapus'), h(async (req) => buang(req, 'invoice', idParam(req))))

// ---------- Kuitansi ----------

const kuitansiSchema = z.object({
  tanggal,
  nama: teks(150).min(1, 'wajib diisi'),
  jumlah: z.coerce.number().int().positive('harus lebih dari 0'),
  untuk_pembayaran: teks(1000).min(1, 'wajib diisi'),
  catatan: teks(255).default(''),
  invoice_id: z.coerce.number().int().positive().nullable().optional(),
  ttd_digital: z.boolean().default(false),
})

const SELECT_KUITANSI = `SELECT k.*, i.nomor AS nomor_invoice, i.telepon AS telepon_invoice FROM kuitansi k LEFT JOIN invoice i ON i.id = k.invoice_id`

dokumenRouter.get('/kuitansi', butuh('kuitansi.lihat'), h(async (req) => {
  const f = filterDaftar(req.query, 'k', ['nama', 'nomor', 'untuk_pembayaran'])
  return rows(`${SELECT_KUITANSI} ${f.sql} ORDER BY k.tanggal DESC, k.nomor_urut DESC`, f.params)
}))

dokumenRouter.get('/kuitansi/:id', butuh('kuitansi.lihat'), h(async (req) => {
  const k = await one(`${SELECT_KUITANSI} WHERE k.id = ?`, [idParam(req)])
  if (!k) throw new HttpError(404, 'Kuitansi tidak ditemukan')
  return { ...k, ttd_digital: Boolean(k.ttd_digital) }
}))

const kolomKuitansi = (d: z.infer<typeof kuitansiSchema>, n: { urut: number; nomor: string }) =>
  [n.urut, n.nomor, d.tanggal, d.nama, d.jumlah, d.untuk_pembayaran, d.catatan, d.invoice_id ?? null, d.ttd_digital]

dokumenRouter.post('/kuitansi', butuh('kuitansi.kelola'), h(async (req) => {
  const d = kuitansiSchema.parse(req.body)
  const id = await dalamTransaksi(async (c) => {
    const n = await nomorDokumen(c, 'kuitansi', d.tanggal)
    const [r] = await c.query<ResultSetHeader>(
      `INSERT INTO kuitansi (nomor_urut, nomor, tanggal, nama, jumlah, untuk_pembayaran, catatan, invoice_id, ttd_digital)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, kolomKuitansi(d, n))
    await catat(req, 'buat', 'kuitansi', r.insertId, `${n.nomor} · ${d.nama} · ${rupiah(d.jumlah)}`, c)
    return r.insertId
  })
  return { id }
}))

dokumenRouter.put('/kuitansi/:id', butuh('kuitansi.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = kuitansiSchema.parse(req.body)
  await dalamTransaksi(async (c) => {
    const [lama] = await c.query<RowDataPacket[]>('SELECT nomor_urut FROM kuitansi WHERE id = ? FOR UPDATE', [id])
    if (!lama.length) throw new HttpError(404, 'Kuitansi tidak ditemukan')
    const n = await nomorDokumen(c, 'kuitansi', d.tanggal, lama[0].nomor_urut)
    await c.query(
      `UPDATE kuitansi SET nomor_urut = ?, nomor = ?, tanggal = ?, nama = ?, jumlah = ?, untuk_pembayaran = ?, catatan = ?, invoice_id = ?, ttd_digital = ?
       WHERE id = ?`, [...kolomKuitansi(d, n), id])
    await catat(req, 'ubah', 'kuitansi', id, `${n.nomor} · ${d.nama} · ${rupiah(d.jumlah)}`, c)
  })
}))

dokumenRouter.delete('/kuitansi/:id', butuh('kuitansi.hapus'), h(async (req) => buang(req, 'kuitansi', idParam(req))))
