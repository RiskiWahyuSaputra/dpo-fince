import { Router } from 'express'
import { z } from 'zod'
import { exec, rows } from '../db.ts'
import { h, HttpError, idParam } from '../lib/http.ts'

export const cashInRouter = Router()

const schema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD'),
  nama: z.string().trim().min(1, 'wajib diisi').max(150),
  cabang_id: z.coerce.number().int().positive().nullable().default(null),
  kemitraan_id: z.coerce.number().int().positive().nullable().default(null),
  nominal: z.coerce.number().int().positive('harus lebih dari 0'),
  keterangan: z.string().trim().max(255).default(''),
})

export const SELECT_CASH_IN = `
  SELECT ci.*, c.kode_drm, c.nama AS cabang, k.no_fppk
  FROM cash_in ci
  LEFT JOIN kemitraan k ON k.id = ci.kemitraan_id
  LEFT JOIN cabang c ON c.id = COALESCE(ci.cabang_id, k.cabang_id)`

cashInRouter.get('/cash-in', h(async (req) => {
  const { bulan } = z.object({ bulan: z.string().regex(/^\d{4}-\d{2}$/).optional() }).parse(req.query)
  return bulan
    ? rows(`${SELECT_CASH_IN} WHERE DATE_FORMAT(ci.tanggal, '%Y-%m') = ? ORDER BY ci.tanggal, ci.id`, [bulan])
    : rows(`${SELECT_CASH_IN} ORDER BY ci.tanggal DESC, ci.id DESC LIMIT 500`)
}))

cashInRouter.post('/cash-in', h(async (req) => {
  const d = schema.parse(req.body)
  const r = await exec('INSERT INTO cash_in (tanggal, nama, cabang_id, kemitraan_id, nominal, keterangan) VALUES (?, ?, ?, ?, ?, ?)',
    [d.tanggal, d.nama, d.cabang_id, d.kemitraan_id, d.nominal, d.keterangan])
  return { id: r.insertId }
}))

cashInRouter.put('/cash-in/:id', h(async (req) => {
  const d = schema.parse(req.body)
  const r = await exec('UPDATE cash_in SET tanggal = ?, nama = ?, cabang_id = ?, kemitraan_id = ?, nominal = ?, keterangan = ? WHERE id = ?',
    [d.tanggal, d.nama, d.cabang_id, d.kemitraan_id, d.nominal, d.keterangan, idParam(req)])
  if (!r.affectedRows) throw new HttpError(404, 'Data cash in tidak ditemukan')
}))

cashInRouter.delete('/cash-in/:id', h(async (req) => {
  await exec('DELETE FROM cash_in WHERE id = ?', [idParam(req)])
}))
