import { useState } from 'react'

/**
 * Nilai terakhir yang bukan null: isi pop-up tetap tampil selama animasi tutup berjalan,
 * walau state pemicunya sudah dikosongkan.
 */
export function useIsiTetap<T>(nilai: T | null): T | null {
  const [sisa, setSisa] = useState(nilai)
  if (nilai !== null && nilai !== sisa) setSisa(nilai)
  return nilai ?? sisa
}
