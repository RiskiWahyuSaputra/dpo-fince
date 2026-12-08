import { Router } from 'express'
import { z } from 'zod'
import { exec, rows } from '../db.ts'
import { h, idParam } from '../lib/http.ts'

export const masterRouter = Router()

const uang = z.coerce.number().int().min(0)

// ---- Cabang (kode DRM)
const cabangSchema = z.object({
  kode_drm: z.string().trim().min(1, 'wajib diisi').max(20).transform((s) => s.toUpperCase()),
  nama: z.string().trim().min(1, 'wajib diisi').max(100),
})

masterRouter.get('/cabang', h(async () => rows('SELECT * FROM cabang ORDER BY kode_drm')))
masterRouter.post('/cabang', h(async (req) => {
  const d = cabangSchema.parse(req.body)
  const r = await exec('INSERT INTO cabang (kode_drm, nama) VALUES (?, ?)', [d.kode_drm, d.nama])
  return { id: r.insertId }
}))
masterRouter.put('/cabang/:id', h(async (req) => {
  const d = cabangSchema.parse(req.body)
  await exec('UPDATE cabang SET kode_drm = ?, nama = ? WHERE id = ?', [d.kode_drm, d.nama, idParam(req)])
}))
masterRouter.delete('/cabang/:id', h(async (req) => {
  await exec('DELETE FROM cabang WHERE id = ?', [idParam(req)])
}))

// ---- Paket kemitraan
const paketSchema = z.object({
  kode: z.string().trim().min(1).max(20).transform((s) => s.toUpperCase()),
  harga_penuh: uang,
  biaya_sewa_ruko: uang,
  biaya_renovasi: uang,
})

masterRouter.get('/paket', h(async () => rows('SELECT * FROM paket ORDER BY kode')))
masterRouter.post('/paket', h(async (req) => {
  const d = paketSchema.parse(req.body)
  const r = await exec('INSERT INTO paket (kode, harga_penuh, biaya_sewa_ruko, biaya_renovasi) VALUES (?, ?, ?, ?)',
    [d.kode, d.harga_penuh, d.biaya_sewa_ruko, d.biaya_renovasi])
  return { id: r.insertId }
}))
masterRouter.put('/paket/:id', h(async (req) => {
  const d = paketSchema.parse(req.body)
  await exec('UPDATE paket SET kode = ?, harga_penuh = ?, biaya_sewa_ruko = ?, biaya_renovasi = ? WHERE id = ?',
    [d.kode, d.harga_penuh, d.biaya_sewa_ruko, d.biaya_renovasi, idParam(req)])
}))
masterRouter.delete('/paket/:id', h(async (req) => {
  await exec('DELETE FROM paket WHERE id = ?', [idParam(req)])
}))

// ---- Pengaturan (kop, penanda tangan, format nomor)
export async function ambilPengaturan(): Promise<Record<string, string>> {
  const r = await rows<{ kunci: string; nilai: string }>('SELECT kunci, nilai FROM pengaturan')
  return Object.fromEntries(r.map((x) => [x.kunci, x.nilai]))
}

masterRouter.get('/pengaturan', h(async () => ambilPengaturan()))
masterRouter.put('/pengaturan', h(async (req) => {
  const d = z.record(z.string(), z.string().max(500)).parse(req.body)
  for (const [k, v] of Object.entries(d)) {
    await exec('INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)', [k, v])
  }
}))
