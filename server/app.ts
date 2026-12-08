import cookieParser from 'cookie-parser'
import express from 'express'
import { authRouter, wajibLogin } from './routes/auth.ts'
import { errorHandler } from './lib/http.ts'
import { kemitraanRouter } from './routes/kemitraan.ts'
import { masterRouter } from './routes/master.ts'

export function buatApp() {
  const app = express()
  app.use(express.json({ limit: '2mb' }))
  app.use(cookieParser())

  app.use('/api/auth', authRouter)
  const api = express.Router()
  api.use(wajibLogin)
  api.use(masterRouter)
  api.use(kemitraanRouter)
  app.use('/api', api)

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }))
  app.use(errorHandler)
  return { app }
}
