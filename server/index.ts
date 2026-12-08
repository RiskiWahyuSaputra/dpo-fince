import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import express from 'express'
import { buatApp } from './app.ts'

const { app } = buatApp()

// Produksi: sajikan hasil build Vite dari server yang sama
const dist = resolve(import.meta.dirname, '../dist')
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(resolve(dist, 'index.html')))
}

const port = Number(process.env.PORT ?? 3001)
app.listen(port, () => console.log(`API DPO Fince jalan di http://localhost:${port}`))
