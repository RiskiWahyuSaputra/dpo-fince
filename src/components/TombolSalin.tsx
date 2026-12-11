import { useState } from 'react'
import Ikon from './Ikon'
import { useNotifikasi } from '../lib/notifikasi'

/** Salin teks (mis. nomor rekening) ke clipboard; ikon berubah sebentar sebagai tanda berhasil */
export default function TombolSalin({ teks, label }: { teks: string; label: string }) {
  const [tersalin, setTersalin] = useState(false)
  const { beritahu } = useNotifikasi()
  const salin = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(teks)
    } catch {
      // Cadangan untuk browser tanpa izin clipboard
      const t = document.createElement('textarea')
      t.value = teks
      document.body.append(t)
      t.select()
      document.execCommand('copy')
      t.remove()
    }
    setTersalin(true)
    setTimeout(() => setTersalin(false), 1500)
    beritahu(`${label} disalin`, teks)
  }
  return (
    <button type="button" className={`tombol-salin${tersalin ? ' tersalin' : ''}`} onClick={salin} title={`Salin ${label.toLowerCase()}`} aria-label={`Salin ${label.toLowerCase()} ${teks}`}>
      <Ikon nama={tersalin ? 'tersalin' : 'salin'} />
    </button>
  )
}
