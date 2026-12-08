import { useTema } from '../lib/tema'
import Ikon from './Ikon'

/** Matahari – saklar – bulan, seperti di kepala sidebar Mazer */
export default function PenggantiTema() {
  const { tema, ganti } = useTema()
  return (
    <div className="pengganti-tema">
      <Ikon nama="matahari" />
      <label title="Mode gelap">
        <input type="checkbox" role="switch" className="saklar" aria-label="Mode gelap"
          checked={tema === 'dark'} onChange={(e) => ganti(e.target.checked ? 'dark' : 'light')} />
      </label>
      <Ikon nama="bulan" />
    </div>
  )
}
