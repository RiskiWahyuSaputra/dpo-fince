import { useCallback, useEffect, useState } from 'react'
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
