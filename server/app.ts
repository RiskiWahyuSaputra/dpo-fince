import cookieParser from 'cookie-parser'
import express from 'express'
import { adminRouter } from './routes/admin.ts'
import { authRouter, wajibLogin } from './routes/auth.ts'
import { errorHandler } from './lib/http.ts'
import { berkasRouter } from './routes/berkas.ts'
import { dokumenRouter } from './routes/dokumen.ts'
import { eksporRouter } from './routes/ekspor.ts'
import { masterRouter } from './routes/master.ts'
import { pengeluaranRouter } from './routes/pengeluaran.ts'
import { perjalananRouter } from './routes/perjalanan.ts'
import { rekapRouter } from './routes/rekap.ts'
import { voucherRouter } from './routes/voucher.ts'

export function buatApp() {
  const app = express()
  // Di belakang Nginx (dan Cloudflare): IP asli pengunjung diambil dari X-Forwarded-For yang dipasang Nginx.
  // Hanya proxy di mesin yang sama yang dipercaya, jadi header palsu dari luar tidak berpengaruh.
  app.set('trust proxy', 'loopback')
  app.use(express.json({ limit: '2mb' }))
  app.use(cookieParser())

  app.use('/api/auth', authRouter)
  const api = express.Router()
  api.use(wajibLogin)
  api.use(masterRouter)
  api.use(dokumenRouter)
  api.use(berkasRouter)
  api.use(rekapRouter)
  api.use(eksporRouter)
  api.use(voucherRouter)
  api.use(pengeluaranRouter)
  api.use(perjalananRouter)
  api.use(adminRouter)
  app.use('/api', api)

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }))
  app.use(errorHandler)
  return { app }
}
