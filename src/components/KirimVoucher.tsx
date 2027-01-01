import { useState } from 'react'
import Ikon from './Ikon'
import TombolWA from './TombolWA'
import { salinTeks } from '../lib/salin'
import { useNotifikasi } from '../lib/notifikasi'
import { pesanTukarVoucher } from '../lib/wa'

type Data = Parameters<typeof pesanTukarVoucher>[0]

/** Pratinjau pesan pemberitahuan ke mitra + tombol salin dan kirim WhatsApp */
export default function KirimVoucher({ v }: { v: Data }) {
  const pesan = pesanTukarVoucher(v)
  const [tersalin, setTersalin] = useState(false)
  const { beritahu } = useNotifikasi()
  const salin = async () => {
    await salinTeks(pesan)
    setTersalin(true)
    setTimeout(() => setTersalin(false), 1500)
    beritahu('Pesan disalin', 'Tempel di chat mitra')
  }
  return (
    <section className="kirim-voucher" aria-label="Pesan untuk mitra">
      <h3>Beri tahu mitra</h3>
      <pre className="pesan-pratinjau">{pesan.replace(/\*/g, '')}</pre>
      <div className="kirim-voucher-aksi">
        <button type="button" className="btn-kedua" onClick={salin}>
          <Ikon nama={tersalin ? 'tersalin' : 'salin'} />{tersalin ? 'Tersalin' : 'Salin pesan'}
        </button>
        <TombolWA pesan={pesan} label="Kirim WA" />
      </div>
    </section>
  )
}
