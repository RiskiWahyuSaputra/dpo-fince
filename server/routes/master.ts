import { Router } from 'express'
import { z } from 'zod'
import { exec, rows } from '../db.ts'
import { catat } from '../lib/aktivitas.ts'
import { h } from '../lib/http.ts'
import { butuh } from './auth.ts'

export const masterRouter = Router()

export async function ambilPengaturan(): Promise<Record<string, string>> {
  const r = await rows<{ kunci: string; nilai: string }>('SELECT kunci, nilai FROM pengaturan')
  return Object.fromEntries(r.map((x) => [x.kunci, x.nilai]))
}

masterRouter.get('/pengaturan', h(async () => ambilPengaturan()))
masterRouter.put('/pengaturan', butuh('template.kelola'), h(async (req) => {
  const d = z.record(z.string().max(50), z.string().max(1000)).parse(req.body)
  for (const [k, v] of Object.entries(d)) {
    await exec('INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)', [k, v])
  }
  await catat(req, 'ubah', 'pengaturan', null, 'Template surat diperbarui')
}))
