import { randomBytes } from 'node:crypto'
import { Router, type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { exec, one } from '../db.ts'
import { catat } from '../lib/aktivitas.ts'
import { h, HttpError } from '../lib/http.ts'
import { cekPassword, hashPassword } from '../lib/password.ts'

const COOKIE = 'dpo_sesi'
const UMUR_HARI = 7

export type Peran = 'admin' | 'staf'
export type Pengguna = { id: number; username: string; nama: string; peran: Peran }

declare module 'express-serve-static-core' {
  interface Request {
    pengguna?: Pengguna
  }
}

async function penggunaDariToken(token: string | undefined) {
  if (!token) return undefined
  return one<Pengguna>(
    `SELECT p.id, p.username, p.nama, p.peran FROM sesi s JOIN pengguna p ON p.id = s.pengguna_id
     WHERE s.token = ? AND s.kedaluwarsa > NOW() AND p.aktif = 1`,
    [token],
  )
}

export async function wajibLogin(req: Request, res: Response, next: NextFunction) {
  try {
    req.pengguna = await penggunaDariToken(req.cookies?.[COOKIE])
    if (!req.pengguna) return res.status(401).json({ error: 'Silakan login dulu.' })
    next()
  } catch (e) {
    next(e)
  }
}

/** Hanya admin: hapus data, Template Surat, pengguna, riwayat, tempat sampah, backup */
export function wajibAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.pengguna?.peran !== 'admin') return res.status(403).json({ error: 'Hanya admin yang boleh melakukan ini.' })
  next()
}

export const authRouter = Router()

authRouter.post('/login', h(async (req, res) => {
  // username tidak peka huruf besar/kecil dan spasi di tepi diabaikan
  const { username, password } = z.object({ username: z.string().trim().toLowerCase().min(1), password: z.string().min(1) }).parse(req.body)
  const u = await one<Pengguna & { password_hash: string; aktif: number }>('SELECT * FROM pengguna WHERE LOWER(username) = ?', [username])
  if (!u || !(await cekPassword(password, u.password_hash))) throw new HttpError(401, 'Username atau password salah.')
  if (!u.aktif) throw new HttpError(403, 'Akun ini sudah dinonaktifkan. Hubungi admin.')
  const token = randomBytes(32).toString('hex')
  await exec('INSERT INTO sesi (token, pengguna_id, kedaluwarsa) VALUES (?, ?, NOW() + INTERVAL ? DAY)', [token, u.id, UMUR_HARI])
  await exec('DELETE FROM sesi WHERE kedaluwarsa < NOW()')
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: UMUR_HARI * 864e5,
  })
  req.pengguna = { id: u.id, username: u.username, nama: u.nama, peran: u.peran }
  await catat(req, 'login', 'sistem', null, `Login dari ${req.ip ?? '-'}`)
  return req.pengguna
}))

authRouter.post('/logout', h(async (req, res) => {
  const token = req.cookies?.[COOKIE]
  if (token) await exec('DELETE FROM sesi WHERE token = ?', [token])
  res.clearCookie(COOKIE)
}))

authRouter.get('/me', h(async (req) => {
  const u = await penggunaDariToken(req.cookies?.[COOKIE])
  if (!u) throw new HttpError(401, 'Belum login')
  return u
}))

authRouter.post('/ganti-password', wajibLogin, h(async (req) => {
  const { lama, baru } = z.object({ lama: z.string(), baru: z.string().min(8, 'minimal 8 karakter') }).parse(req.body)
  const u = await one<{ password_hash: string }>('SELECT password_hash FROM pengguna WHERE id = ?', [req.pengguna!.id])
  if (!u || !(await cekPassword(lama, u.password_hash))) throw new HttpError(400, 'Password lama salah.')
  await exec('UPDATE pengguna SET password_hash = ? WHERE id = ?', [await hashPassword(baru), req.pengguna!.id])
}))
