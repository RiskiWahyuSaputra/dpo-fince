import { useTema } from '../lib/tema'
import Ikon from './Ikon'

/** Satu tombol: bulan saat terang (ganti ke gelap), matahari saat gelap (ganti ke terang) */
export default function PenggantiTema() {
  const { tema, ganti } = useTema()
  const gelap = tema === 'dark'
  return (
    <button type="button" className="pengganti-tema" aria-pressed={gelap}
      title={gelap ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'} aria-label="Mode gelap"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        ganti(gelap ? 'light' : 'dark', { x: r.left + r.width / 2, y: r.top + r.height / 2 })
      }}>
      {/* key berganti -> ikon diputar masuk setiap tema berubah */}
      <span key={tema} className="ikon-tema"><Ikon nama={gelap ? 'matahari' : 'bulan'} /></span>
    </button>
  )
}
