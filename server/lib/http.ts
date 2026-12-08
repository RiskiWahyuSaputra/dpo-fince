import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Handler = (req: Request, res: Response) => Promise<unknown>

/** Bungkus handler async agar error diteruskan ke error middleware */
export const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).then((data) => {
    if (!res.headersSent) res.json(data ?? { ok: true })
  }, next)
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const pesan = err.issues.map((i) => `${i.path.join('.') || 'data'}: ${i.message}`).join('; ')
    return res.status(400).json({ error: pesan })
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
  const e = err as { code?: string; message?: string }
  if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Data sudah ada (duplikat).' })
  if (e.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ error: 'Data masih dipakai di tempat lain.' })
  console.error(err)
  res.status(500).json({ error: 'Terjadi kesalahan di server.' })
}

export const idParam = (req: Request) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'ID tidak valid')
  return id
}
