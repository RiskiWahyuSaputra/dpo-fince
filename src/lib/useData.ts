import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from './api'

/** Ambil data GET dan sediakan fungsi muat ulang */
export function useData<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [memuat, setMemuat] = useState(false)

  const muat = useCallback(async () => {
    if (!url) return
    setMemuat(true)
    setError('')
    try {
      setData(await api.get<T>(url))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setMemuat(false)
    }
  }, [url])

  useEffect(() => {
    muat()
  }, [muat])

  return { data, error, memuat, muat, setData }
}

/** Tutup pop-up detail (/invoice/:id): Back bila dibuka dari daftar, selain itu pindah ke daftar tanpa menambah riwayat */
export function useTutupDetail(daftar: string) {
  const nav = useNavigate()
  const lokasi = useLocation()
  const dariDaftar = (lokasi.state as { dariDaftar?: boolean } | null)?.dariDaftar
  return () => (dariDaftar ? nav(-1) : nav(daftar, { replace: true }))
}
