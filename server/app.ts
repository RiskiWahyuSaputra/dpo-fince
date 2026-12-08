import cookieParser from 'cookie-parser'
import express from 'express'
import { authRouter, wajibLogin } from './routes/auth.ts'
import { errorHandler } from './lib/http.ts'
import { berkasRouter } from './routes/berkas.ts'
import { cashInRouter } from './routes/cashin.ts'
import { imporRouter } from './routes/impor.ts'
import { kemitraanRouter } from './routes/kemitraan.ts'
import { masterRouter } from './routes/master.ts'
import { rekapRouter } from './routes/rekap.ts'
import { templateRouter } from './routes/template.ts'

export function buatApp() {
  const app = express()
  app.use(express.json({ limit: '2mb' }))
  app.use(cookieParser())

  app.use('/api/auth', authRouter)
  const api = express.Router()
  api.use(wajibLogin)
  api.use(masterRouter)
  api.use(kemitraanRouter)
  api.use(templateRouter)
  api.use(cashInRouter)
  api.use(rekapRouter)
  api.use(imporRouter)
  api.use(berkasRouter)
  app.use('/api', api)

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }))
  app.use(errorHandler)
  return { app }
}
