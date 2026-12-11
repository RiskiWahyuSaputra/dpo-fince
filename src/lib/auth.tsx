import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'

export type Peran = 'admin' | 'staf'
export type Pengguna = { id: number; username: string; nama: string; peran: Peran }

type Ctx = {
  pengguna: Pengguna | null
  /** Admin: boleh hapus data, ubah Template Surat, kelola pengguna, lihat riwayat */
  admin: boolean
  memuat: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthCtx = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pengguna, setPengguna] = useState<Pengguna | null>(null)
  const [memuat, setMemuat] = useState(true)

  useEffect(() => {
    api.get<Pengguna>('/auth/me').then(setPengguna, () => setPengguna(null)).finally(() => setMemuat(false))
    const habis = () => setPengguna(null)
    window.addEventListener('sesi-habis', habis)
    return () => window.removeEventListener('sesi-habis', habis)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    setPengguna(await api.post<Pengguna>('/auth/login', { username, password }))
  }, [])

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {})
    setPengguna(null)
  }, [])

  return <AuthCtx.Provider value={{ pengguna, admin: pengguna?.peran === 'admin', memuat, login, logout }}>{children}</AuthCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const c = useContext(AuthCtx)
  if (!c) throw new Error('useAuth di luar AuthProvider')
  return c
}
