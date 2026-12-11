import { randomBytes } from 'node:crypto'
import { Router, type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { exec, one } from '../db.ts'
import { catat } from '../lib/aktivitas.ts'
import { h, HttpError } from '../lib/http.ts'
import { bacaIzin, type Izin } from '../lib/izin.ts'
import { catatBerhasil, catatGagal, cekTerkunci, labelSisa } from '../lib/batasLogin.ts'
import { ambilKeamanan } from '../lib/keamanan.ts'
import { cekPassword, hashPassword } from '../lib/password.ts'

const COOKIE = 'dpo_sesi'
const COOKIE_OAUTH = 'dpo_oauth'
const UMUR_HARI = 7
const produksi = process.env.NODE_ENV === 'production'

export type Pengguna = {
  id: number; username: string; nama: string; email: string | null
  peran_id: number; peran: string; admin: boolean; izin: Izin[]
}

declare module 'express-serve-static-core' {
  interface Request {
    pengguna?: Pengguna
  }
}

type BarisPengguna = {
  id: number; username: string; nama: string; email: string | null; password_hash: string; aktif: number
  peran_id: number; peran: string | null; izin: string | null; sistem: number | null
}
const SELECT_PENGGUNA = `
  SELECT p.id, p.username, p.nama, p.email, p.password_hash, p.aktif, p.peran_id, r.nama AS peran, r.izin, r.sistem
  FROM pengguna p LEFT JOIN peran r ON r.id = p.peran_id`

const kePengguna = (u: BarisPengguna): Pengguna => ({
  id: u.id, username: u.username, nama: u.nama, email: u.email,
  peran_id: u.peran_id, peran: u.peran ?? '-', admin: Boolean(u.sistem), izin: bacaIzin(u.izin, u.sistem),
})

const labelMenit = (m: number) => (m >= 60 ? `${m / 60} jam` : `${m} menit`)

/**
 * Pengguna dari cookie sesi. Sesi yang tidak dipakai lebih lama dari batas "logout otomatis" dihapus.
 * catatAktif: perbarui waktu aktif terakhir (setiap permintaan API; paling sering sekali per menit).
 */
async function penggunaDariToken(token: string | undefined, catatAktif = true): Promise<{ u?: Pengguna; alasan?: string }> {
  if (!token) return {}
  const u = await one<BarisPengguna & { diam_detik: number | null }>(
    `${SELECT_PENGGUNA.replace('SELECT ', 'SELECT TIMESTAMPDIFF(SECOND, s.terakhir_aktif, NOW()) AS diam_detik, ')}
     JOIN sesi s ON s.pengguna_id = p.id WHERE s.token = ? AND s.kedaluwarsa > NOW() AND p.aktif = 1`, [token])
  if (!u) return {}
  const { diam_menit } = await ambilKeamanan()
  if (diam_menit && u.diam_detik !== null && u.diam_detik > diam_menit * 60) {
    await exec('DELETE FROM sesi WHERE token = ?', [token])
    return { alasan: `Anda otomatis keluar karena tidak aktif lebih dari ${labelMenit(diam_menit)}. Silakan masuk lagi.` }
  }
  if (catatAktif && (u.diam_detik === null || u.diam_detik >= 60)) await exec('UPDATE sesi SET terakhir_aktif = NOW() WHERE token = ?', [token])
  return { u: kePengguna(u) }
}

export async function wajibLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const { u, alasan } = await penggunaDariToken(req.cookies?.[COOKIE])
    req.pengguna = u
    if (!u) return res.status(401).json({ error: alasan ?? 'Silakan login dulu.' })
    next()
  } catch (e) {
    next(e)
  }
}

export const punya = (req: Request, ...izin: Izin[]) => !!req.pengguna && izin.some((x) => req.pengguna!.izin.includes(x))

/** Lanjut bila pengguna memiliki salah satu izin yang disebut */
export const butuh = (...izin: Izin[]) => (req: Request, res: Response, next: NextFunction) => {
  if (!punya(req, ...izin)) return res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk ini.' })
  next()
}

async function buatSesi(req: Request, res: Response, u: BarisPengguna, cara: string) {
  const token = randomBytes(32).toString('hex')
  await exec('INSERT INTO sesi (token, pengguna_id, kedaluwarsa, terakhir_aktif) VALUES (?, ?, NOW() + INTERVAL ? DAY, NOW())', [token, u.id, UMUR_HARI])
  await exec('DELETE FROM sesi WHERE kedaluwarsa < NOW()')
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: produksi, maxAge: UMUR_HARI * 864e5 })
  req.pengguna = kePengguna(u)
  await catat(req, 'login', 'sistem', null, `Login ${cara} dari ${req.ip ?? '-'}`)
  return req.pengguna
}

export const authRouter = Router()

authRouter.post('/login', h(async (req, res) => {
  // username tidak peka huruf besar/kecil dan spasi di tepi diabaikan; boleh juga memakai email
  const { username, password } = z.object({ username: z.string().trim().toLowerCase().min(1), password: z.string().min(1) }).parse(req.body)
  // Dimatikan hanya berlaku bila login Google sudah diatur, agar tidak ada yang terkunci
  if (!(await ambilKeamanan()).password_aktif && googleAktif()) throw new HttpError(403, 'Login dengan password dimatikan. Gunakan "Masuk dengan Google".')
  // Batas percobaan: diperiksa sebelum password dicek, jadi password benar pun ditolak selama terkunci
  const ip = req.ip ?? '-'
  const terkunci = cekTerkunci(ip, username)
  if (terkunci) throw new HttpError(429, `Terlalu banyak percobaan yang salah. Coba lagi dalam ${labelSisa(terkunci)}.`)
  const u = await one<BarisPengguna>(`${SELECT_PENGGUNA} WHERE LOWER(p.username) = ? OR LOWER(p.email) = ?`, [username, username])
  // Akun tanpa password hanya bisa masuk lewat Google
  if (!u || !u.password_hash || !(await cekPassword(password, u.password_hash))) {
    const { baru, sisa } = catatGagal(ip, username)
    if (baru.length) {
      const apa = baru.includes('ip') ? `IP ${ip}` : baru.includes('akun') ? `username "${username}" (dari banyak IP)` : `username "${username}" dari IP ${ip}`
      await catat(req, 'login_dikunci', 'sistem', u?.id ?? null, `Login ${apa} dikunci 15 menit setelah password salah berulang kali`)
      throw new HttpError(429, 'Terlalu banyak percobaan yang salah. Login dikunci 15 menit.')
    }
    throw new HttpError(401, sisa <= 2 ? `Username atau password salah. Sisa ${sisa} percobaan sebelum dikunci 15 menit.` : 'Username atau password salah.')
  }
  if (!u.aktif) throw new HttpError(403, 'Akun ini sudah dinonaktifkan. Hubungi admin.')
  catatBerhasil(ip, username)
  return buatSesi(req, res, u, 'dengan password')
}))

authRouter.post('/logout', h(async (req, res) => {
  const token = req.cookies?.[COOKIE]
  if (token) await exec('DELETE FROM sesi WHERE token = ?', [token])
  res.clearCookie(COOKIE)
}))

authRouter.get('/me', h(async (req) => {
  // Membuka aplikasi tidak dihitung sebagai aktivitas; hanya pemakaian (permintaan API dan sinyal /aktif)
  const { u, alasan } = await penggunaDariToken(req.cookies?.[COOKIE], false)
  if (!u) throw new HttpError(401, alasan ?? 'Belum login')
  return { ...u, diam_menit: (await ambilKeamanan()).diam_menit }
}))

/** Sinyal dari browser bahwa pengguna masih memakai aplikasi (mengetik, menggulir, mengklik) */
authRouter.post('/aktif', wajibLogin, h(async () => ({ ok: true })))

authRouter.post('/ganti-password', wajibLogin, h(async (req) => {
  const { lama, baru } = z.object({ lama: z.string(), baru: z.string().min(8, 'minimal 8 karakter') }).parse(req.body)
  const ip = req.ip ?? '-', akun = req.pengguna!.username.toLowerCase()
  const terkunci = cekTerkunci(ip, akun)
  if (terkunci) throw new HttpError(429, `Terlalu banyak percobaan yang salah. Coba lagi dalam ${labelSisa(terkunci)}.`)
  const u = await one<{ password_hash: string }>('SELECT password_hash FROM pengguna WHERE id = ?', [req.pengguna!.id])
  // Akun yang belum punya password (masuk lewat Google) boleh membuat password tanpa password lama
  if (!u || (u.password_hash && !(await cekPassword(lama, u.password_hash)))) {
    if (catatGagal(ip, akun).baru.length) await catat(req, 'login_dikunci', 'sistem', req.pengguna!.id, `Ganti password @${akun} dikunci 15 menit setelah password lama salah berulang kali`)
    throw new HttpError(400, 'Password lama salah.')
  }
  await exec('UPDATE pengguna SET password_hash = ? WHERE id = ?', [await hashPassword(baru), req.pengguna!.id])
}))

// ---------- Masuk dengan Google (OAuth 2.0, alur authorization code di server) ----------
// Butuh GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di .env. Hanya email yang sudah didaftarkan di menu Pengguna yang bisa masuk.
const google = () => ({
  id: process.env.GOOGLE_CLIENT_ID ?? '',
  rahasia: process.env.GOOGLE_CLIENT_SECRET ?? '',
  tokenUrl: process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
  authUrl: process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth',
})
const googleAktif = () => Boolean(google().id && google().rahasia)

/** Alamat callback: APP_URL di .env (mis. https://dpo-finance.my.id), atau dari header permintaan */
function alamatCallback(req: Request) {
  const dasar = process.env.APP_URL?.replace(/\/+$/, '')
    || `${String(req.headers['x-forwarded-proto'] ?? req.protocol).split(',')[0]}://${req.get('host')}`
  return `${dasar}/api/auth/google/callback`
}

/** Untuk halaman login: tombol Google tampil bila sudah diatur; form password tampil bila tidak dimatikan */
authRouter.get('/status', h(async () => ({ google: googleAktif(), password: (await ambilKeamanan()).password_aktif || !googleAktif() })))

authRouter.get('/google', (req, res) => {
  if (!googleAktif()) return res.redirect('/?login=google_belum_diatur')
  const state = randomBytes(24).toString('hex')
  res.cookie(COOKIE_OAUTH, state, { httpOnly: true, sameSite: 'lax', secure: produksi, maxAge: 10 * 60_000, path: '/api/auth/google' })
  const q = new URLSearchParams({
    client_id: google().id, redirect_uri: alamatCallback(req), response_type: 'code',
    scope: 'openid email profile', state, prompt: 'select_account',
  })
  res.redirect(`${google().authUrl}?${q}`)
})

/** Isi id_token (JWT). Token diterima langsung dari server Google lewat HTTPS, jadi isinya dapat dipercaya. */
function isiToken(jwt: string) {
  const bagian = jwt.split('.')[1]
  return JSON.parse(Buffer.from(bagian, 'base64url').toString('utf8')) as {
    aud: string; iss: string; exp: number; email?: string; email_verified?: boolean; name?: string
  }
}

authRouter.get('/google/callback', async (req, res) => {
  const gagal = (kode: string) => { res.clearCookie(COOKIE_OAUTH, { path: '/api/auth/google' }); res.redirect(`/?login=${kode}`) }
  try {
    const { code, state, error } = req.query as Record<string, string | undefined>
    if (error) return gagal('dibatalkan')
    if (!code || !state || state !== req.cookies?.[COOKIE_OAUTH]) return gagal('kedaluwarsa')
    const r = await fetch(google().tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: google().id, client_secret: google().rahasia, redirect_uri: alamatCallback(req), grant_type: 'authorization_code',
      }),
    })
    const tok = (await r.json()) as { id_token?: string }
    if (!r.ok || !tok.id_token) return gagal('gagal')
    const t = isiToken(tok.id_token)
    const sah = t.aud === google().id && ['accounts.google.com', 'https://accounts.google.com'].includes(t.iss) && t.exp * 1000 > Date.now()
    if (!sah || !t.email || !t.email_verified) return gagal('gagal')
    const u = await one<BarisPengguna>(`${SELECT_PENGGUNA} WHERE LOWER(p.email) = ?`, [t.email.toLowerCase()])
    if (!u) return gagal('tidak_terdaftar')
    if (!u.aktif) return gagal('nonaktif')
    res.clearCookie(COOKIE_OAUTH, { path: '/api/auth/google' })
    await buatSesi(req, res, u, `dengan Google (${t.email})`)
    res.redirect('/dashboard')
  } catch (e) {
    console.error('Login Google gagal', e)
    gagal('gagal')
  }
})
