import { Router } from 'express'
import { z } from 'zod'
import { exec, one, rows } from '../db.ts'
import { h, HttpError } from '../lib/http.ts'
import { templateDefault } from '../template-default.ts'

export const templateRouter = Router()

const jenisParam = (j: unknown) => {
  const s = String(j).toUpperCase()
  if (!templateDefault.some((t) => t.jenis === s)) throw new HttpError(404, 'Jenis dokumen tidak dikenal')
  return s
}

templateRouter.get('/template', h(async () => rows("SELECT * FROM template_dokumen ORDER BY FIELD(jenis, 'FPPK', 'MOU', 'PEMBERITAHUAN')")))

templateRouter.get('/template/:jenis', h(async (req) => {
  const t = await one('SELECT * FROM template_dokumen WHERE jenis = ?', [jenisParam(req.params.jenis)])
  if (!t) throw new HttpError(404, 'Template tidak ditemukan')
  return t
}))

templateRouter.put('/template/:jenis', h(async (req) => {
  const jenis = jenisParam(req.params.jenis)
  const d = z.object({ judul: z.string().trim().min(1).max(150), isi: z.string().min(1).max(60000) }).parse(req.body)
  await exec('INSERT INTO template_dokumen (jenis, judul, isi) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE judul = VALUES(judul), isi = VALUES(isi)',
    [jenis, d.judul, d.isi])
}))

templateRouter.post('/template/:jenis/reset', h(async (req) => {
  const jenis = jenisParam(req.params.jenis)
  const t = templateDefault.find((x) => x.jenis === jenis)!
  await exec('UPDATE template_dokumen SET judul = ?, isi = ? WHERE jenis = ?', [t.judul, t.isi, jenis])
  return t
}))
