import { useState } from 'react'
import Ikon from './Ikon'
import { useNotifikasi } from '../lib/notifikasi'
import { salinTeks } from '../lib/salin'

/** Salin teks (mis. nomor rekening) ke clipboard; ikon berubah sebentar sebagai tanda berhasil */
export default function TombolSalin({ teks, label }: { teks: string; label: string }) {
  const [tersalin, setTersalin] = useState(false)
  const { beritahu } = useNotifikasi()
  const salin = async (e: React.MouseEvent) => {
    e.stopPropagation()
    await salinTeks(teks)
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
