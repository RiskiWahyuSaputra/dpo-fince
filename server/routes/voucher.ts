// Tukar saldo voucher: laba = jumlah x admin fee, dibayarkan = jumlah - laba (dihitung di server).
import { Router } from 'express'
import type { ResultSetHeader } from 'mysql2/promise'
import { z } from 'zod'
import { one, pool, rows } from '../db.ts'
import { catat, rupiah } from '../lib/aktivitas.ts'
import { h, HttpError, idParam } from '../lib/http.ts'
import { buang } from '../lib/sampah.ts'
import { butuh } from './auth.ts'

export const voucherRouter = Router()

/** Pilihan admin fee (%). Samakan dengan ADMIN_FEE_VOUCHER di src/lib/format.ts */
export const ADMIN_FEE_VOUCHER = [1, 2, 5]

const teks = (maks: number) => z.string().trim().max(maks)

const voucherSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal YYYY-MM-DD'),
  nama: teks(150).min(1, 'wajib diisi'),
  bank: teks(60).min(1, 'wajib diisi'),
  no_rekening: teks(40).min(1, 'wajib diisi'),
  jumlah: z.coerce.number().int().positive('harus lebih dari 0'),
  admin_fee_persen: z.coerce.number().refine((n) => ADMIN_FEE_VOUCHER.includes(n), 'pilihan admin fee tidak dikenal'),
  catatan: teks(255).default(''),
})

function kolom(d: z.infer<typeof voucherSchema>) {
  const laba = Math.round((d.jumlah * d.admin_fee_persen) / 100)
  return [d.tanggal, d.nama, d.bank, d.no_rekening, d.jumlah, d.admin_fee_persen, laba, d.jumlah - laba, d.catatan]
}

function filterVoucher(q: Record<string, unknown>) {
  const where: string[] = []
  const params: unknown[] = []
  const bulan = typeof q.bulan === 'string' && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : ''
  const cari = typeof q.cari === 'string' ? q.cari.trim() : ''
  if (bulan) {
    where.push(`DATE_FORMAT(tanggal, '%Y-%m') = ?`)
    params.push(bulan)
  }
  if (cari) {
    where.push('(nama LIKE ? OR bank LIKE ? OR no_rekening LIKE ?)')
    params.push(...Array(3).fill(`%${cari}%`))
  }
  return { bulan, cari, sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params }
}

const daftarVoucher = (f: ReturnType<typeof filterVoucher>) =>
  rows(`SELECT * FROM tukar_voucher ${f.sql} ORDER BY tanggal DESC, id DESC`, f.params)

voucherRouter.get('/tukar-voucher', butuh('voucher.lihat'), h(async (req) => daftarVoucher(filterVoucher(req.query))))

// Penukar yang pernah dicatat: untuk mengisi otomatis nama, bank, dan rekening di form
voucherRouter.get('/tukar-voucher/penukar', butuh('voucher.lihat', 'voucher.kelola'), h(async () => rows(
  `SELECT nama, bank, no_rekening, MAX(tanggal) AS terakhir, COUNT(*) AS kali
   FROM tukar_voucher GROUP BY nama, bank, no_rekening ORDER BY terakhir DESC, MAX(id) DESC LIMIT 1000`)))

voucherRouter.get('/tukar-voucher/:id', butuh('voucher.lihat', 'voucher.kelola'), h(async (req) => {
  const v = await one('SELECT * FROM tukar_voucher WHERE id = ?', [idParam(req)])
  if (!v) throw new HttpError(404, 'Data tukar voucher tidak ditemukan')
  return v
}))

const ringkasVoucher = (d: z.infer<typeof voucherSchema>) => `${d.nama} · ${d.bank} · ${rupiah(d.jumlah)} (fee ${d.admin_fee_persen}%)`

voucherRouter.post('/tukar-voucher', butuh('voucher.kelola'), h(async (req) => {
  const d = voucherSchema.parse(req.body)
  const [r] = await pool.query<ResultSetHeader>(
    `INSERT INTO tukar_voucher (tanggal, nama, bank, no_rekening, jumlah, admin_fee_persen, laba, dibayarkan, catatan)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, kolom(d))
  await catat(req, 'buat', 'tukar_voucher', r.insertId, ringkasVoucher(d))
  return { id: r.insertId }
}))

voucherRouter.put('/tukar-voucher/:id', butuh('voucher.kelola'), h(async (req) => {
  const id = idParam(req)
  const d = voucherSchema.parse(req.body)
  const [r] = await pool.query<ResultSetHeader>(
    `UPDATE tukar_voucher SET tanggal = ?, nama = ?, bank = ?, no_rekening = ?, jumlah = ?, admin_fee_persen = ?, laba = ?, dibayarkan = ?, catatan = ?
     WHERE id = ?`, [...kolom(d), id])
  if (!r.affectedRows) throw new HttpError(404, 'Data tukar voucher tidak ditemukan')
  await catat(req, 'ubah', 'tukar_voucher', id, ringkasVoucher(d))
}))

voucherRouter.delete('/tukar-voucher/:id', butuh('voucher.hapus'), h(async (req) => buang(req, 'tukar_voucher', idParam(req))))
