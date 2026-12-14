import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError } from './api'
import type { Izin } from './izin'

export type Pengguna = {
  id: number; username: string; nama: string; email: string | null
  peran_id: number; peran: string; admin: boolean; izin: Izin[]
  /** Logout otomatis setelah sekian menit tidak aktif; 0 = tidak pernah */
  diam_menit: number
}

type Ctx = {
  pengguna: Pengguna | null
  /** Peran Admin bawaan (semua izin) */
  admin: boolean
  /** Punya salah satu izin yang disebut */
  bisa: (...izin: Izin[]) => boolean
  memuat: boolean
  /** Pesan untuk halaman login (mis. keluar otomatis karena tidak aktif) */
  pesanKeluar: string
  login: (username: string, password: string) => Promise<void>
  logout: (pesan?: string) => Promise<void>
  muatUlang: () => Promise<void>
}

/** Penanda "baru saja masuk" (sessionStorage) untuk popup sambutan; dipasang setelah login berhasil atau sebelum ke Google */
// eslint-disable-next-line react-refresh/only-export-components
export const KUNCI_SAMBUT = 'dpo_sambut'
// eslint-disable-next-line react-refresh/only-export-components
export const tandaiBaruMasuk = () => { try { sessionStorage.setItem(KUNCI_SAMBUT, '1') } catch { /* penyimpanan diblokir */ } }

const AuthCtx = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pengguna, setPengguna] = useState<Pengguna | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [pesanKeluar, setPesanKeluar] = useState('')

  const muatUlang = useCallback(async () => {
    try {
      setPengguna(await api.get<Pengguna>('/auth/me'))
    } catch (e) {
      setPengguna(null)
      // Sesi berakhir karena tidak aktif: tampilkan alasannya di halaman login
      if (e instanceof ApiError && e.message.includes('tidak aktif')) setPesanKeluar(e.message)
    }
  }, [])

  useEffect(() => {
    muatUlang().finally(() => setMemuat(false))
    const habis = (e: Event) => {
      setPengguna(null)
      const pesan = (e as CustomEvent<string>).detail
      if (pesan) setPesanKeluar(pesan)
    }
    window.addEventListener('sesi-habis', habis)
    return () => window.removeEventListener('sesi-habis', habis)
  }, [muatUlang])

  const login = useCallback(async (username: string, password: string) => {
    await api.post('/auth/login', { username, password })
    tandaiBaruMasuk()
    setPesanKeluar('')
    await muatUlang()
  }, [muatUlang])

  const logout = useCallback(async (pesan = '') => {
    await api.post('/auth/logout').catch(() => {})
    setPesanKeluar(pesan)
    setPengguna(null)
  }, [])

  const bisa = useCallback((...izin: Izin[]) => !!pengguna && izin.some((x) => pengguna.izin.includes(x)), [pengguna])

  return (
    <AuthCtx.Provider value={{ pengguna, admin: !!pengguna?.admin, bisa, memuat, pesanKeluar, login, logout, muatUlang }}>
      {children}
    </AuthCtx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const c = useContext(AuthCtx)
  if (!c) throw new Error('useAuth di luar AuthProvider')
  return c
}
