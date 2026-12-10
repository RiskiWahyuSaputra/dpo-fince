// Tukar saldo voucher: laba = jumlah x admin fee, dibayarkan = jumlah - laba (dihitung di server).
import { Router } from 'express'
import type { ResultSetHeader } from 'mysql2/promise'
import { z } from 'zod'
import { one, pool, rows } from '../db.ts'
import { excelVoucher, labelPeriode, pdfVoucher, type BarisVoucher, type Periode } from '../lib/ekspor-voucher.ts'
import { h, HttpError, idParam } from '../lib/http.ts'

export const voucherRouter = Router()

/** Pilihan admin fee (%). Samakan dengan ADMIN_FEE_VOUCHER di src/lib/format.ts */
export const ADMIN_FEE_VOUCHER = [1, 2]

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
  rows<BarisVoucher>(`SELECT * FROM tukar_voucher ${f.sql} ORDER BY tanggal DESC, id DESC`, f.params)

voucherRouter.get('/tukar-voucher', h(async (req) => daftarVoucher(filterVoucher(req.query))))

// Ekspor satu bulan (?bulan=2026-12) atau setahun dirinci per bulan (?tahun=2026), urut tanggal lama ke baru
const EKSPOR = {
  excel: { buat: excelVoucher, ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  pdf: { buat: pdfVoucher, ext: 'pdf', mime: 'application/pdf' },
} as const

voucherRouter.get('/tukar-voucher/ekspor/:format', h(async (req, res) => {
  const fmt = EKSPOR[req.params.format as keyof typeof EKSPOR]
  if (!fmt) throw new HttpError(404, 'Format tidak dikenal')
  const { bulan, tahun } = req.query
  let periode: Periode
  if (typeof bulan === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(bulan)) periode = { bulan }
  else if (typeof tahun === 'string' && /^\d{4}$/.test(tahun)) periode = { tahun }
  else throw new HttpError(400, 'Pilih bulan atau tahun yang akan diekspor')

  const data = await rows<BarisVoucher>(
    `SELECT * FROM tukar_voucher WHERE ${'bulan' in periode ? `DATE_FORMAT(tanggal, '%Y-%m')` : 'YEAR(tanggal)'} = ? ORDER BY tanggal, id`,
    ['bulan' in periode ? periode.bulan : Number(periode.tahun)])
  const perusahaan = (await one<{ nilai: string }>(`SELECT nilai FROM pengaturan WHERE kunci = 'perusahaan_nama'`))?.nilai ?? ''
  const isi = await fmt.buat(data, { perusahaan, periode })
  const nama = `Rekap Tukar Voucher - ${labelPeriode(periode)}.${fmt.ext}`
  res.setHeader('Content-Type', fmt.mime)
  res.setHeader('Content-Disposition', `attachment; filename="${nama}"; filename*=UTF-8''${encodeURIComponent(nama)}`)
  res.send(isi)
}))

// Penukar yang pernah dicatat: untuk mengisi otomatis nama, bank, dan rekening di form
voucherRouter.get('/tukar-voucher/penukar', h(async () => rows(
  `SELECT nama, bank, no_rekening, MAX(tanggal) AS terakhir, COUNT(*) AS kali
   FROM tukar_voucher GROUP BY nama, bank, no_rekening ORDER BY terakhir DESC, MAX(id) DESC LIMIT 1000`)))

voucherRouter.get('/tukar-voucher/:id', h(async (req) => {
  const v = await one('SELECT * FROM tukar_voucher WHERE id = ?', [idParam(req)])
  if (!v) throw new HttpError(404, 'Data tukar voucher tidak ditemukan')
  return v
}))

voucherRouter.post('/tukar-voucher', h(async (req) => {
  const [r] = await pool.query<ResultSetHeader>(
    `INSERT INTO tukar_voucher (tanggal, nama, bank, no_rekening, jumlah, admin_fee_persen, laba, dibayarkan, catatan)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, kolom(voucherSchema.parse(req.body)))
  return { id: r.insertId }
}))

voucherRouter.put('/tukar-voucher/:id', h(async (req) => {
  const id = idParam(req)
  const [r] = await pool.query<ResultSetHeader>(
    `UPDATE tukar_voucher SET tanggal = ?, nama = ?, bank = ?, no_rekening = ?, jumlah = ?, admin_fee_persen = ?, laba = ?, dibayarkan = ?, catatan = ?
     WHERE id = ?`, [...kolom(voucherSchema.parse(req.body)), id])
  if (!r.affectedRows) throw new HttpError(404, 'Data tukar voucher tidak ditemukan')
}))

voucherRouter.delete('/tukar-voucher/:id', h(async (req) => {
  await pool.query('DELETE FROM tukar_voucher WHERE id = ?', [idParam(req)])
}))
