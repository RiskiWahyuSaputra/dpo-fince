import { Router } from 'express'
import multer from 'multer'
import { exec, one, rows } from '../db.ts'
import { catat } from '../lib/aktivitas.ts'
import { h, HttpError } from '../lib/http.ts'
import { butuh } from './auth.ts'

export const berkasRouter = Router()

const KUNCI = ['kop', 'ttd', 'stempel']
const MIME = ['image/png', 'image/jpeg', 'image/webp']
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

const kunciParam = (k: unknown) => {
  const s = String(k)
  if (!KUNCI.includes(s)) throw new HttpError(404, 'Berkas tidak dikenal')
  return s
}

berkasRouter.get('/berkas', h(async () => rows('SELECT kunci, mime, diubah_pada FROM berkas')))

berkasRouter.get('/berkas/:kunci', h(async (req, res) => {
  const b = await one<{ mime: string; isi: Buffer }>('SELECT mime, isi FROM berkas WHERE kunci = ?', [kunciParam(req.params.kunci)])
  if (!b) throw new HttpError(404, 'Belum diunggah')
  res.setHeader('Content-Type', b.mime)
  res.setHeader('Cache-Control', 'private, no-cache')
  res.end(b.isi)
}))

berkasRouter.put('/berkas/:kunci', butuh('template.kelola'), upload.single('file'), h(async (req) => {
  const kunci = kunciParam(req.params.kunci)
  if (!req.file) throw new HttpError(400, 'Pilih gambar dulu.')
  if (!MIME.includes(req.file.mimetype)) throw new HttpError(400, 'Gambar harus PNG, JPG, atau WEBP.')
  await exec('INSERT INTO berkas (kunci, mime, isi) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE mime = VALUES(mime), isi = VALUES(isi)',
    [kunci, req.file.mimetype, req.file.buffer])
  await catat(req, 'ubah', 'berkas', null, `Gambar ${kunci} diunggah`)
}))

berkasRouter.delete('/berkas/:kunci', butuh('template.kelola'), h(async (req) => {
  const kunci = kunciParam(req.params.kunci)
  await exec('DELETE FROM berkas WHERE kunci = ?', [kunci])
  await catat(req, 'hapus', 'berkas', null, `Gambar ${kunci} dihapus`)
}))
