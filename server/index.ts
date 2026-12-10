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
// Di VPS isi HOST=127.0.0.1 agar hanya bisa diakses lewat Nginx, bukan langsung dari internet
const host = process.env.HOST || undefined
app.listen(port, host as string, () => console.log(`API DPO Finance jalan di http://${host ?? 'localhost'}:${port}`))
