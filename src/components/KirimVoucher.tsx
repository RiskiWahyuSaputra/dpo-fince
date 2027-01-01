import { useState } from 'react'
import Ikon from './Ikon'
import TombolWA from './TombolWA'
import { salinTeks } from '../lib/salin'
import { useNotifikasi } from '../lib/notifikasi'
import { pesanTukarVoucher } from '../lib/wa'

type Data = Parameters<typeof pesanTukarVoucher>[0]

const inisial = (nama: string) => nama.split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0].toUpperCase()).join('') || '?'

/** Tampilkan *teks* sebagai tebal, seperti di WhatsApp */
const tebalWA = (pesan: string) =>
  pesan.split(/(\*[^*\n]+\*)/g).map((b, i) => b.startsWith('*') && b.endsWith('*') && b.length > 2 ? <strong key={i}>{b.slice(1, -1)}</strong> : b)

/** Pratinjau pesan pemberitahuan ke mitra + tombol salin dan kirim WhatsApp */
export default function KirimVoucher({ v }: { v: Data }) {
  const pesan = pesanTukarVoucher(v)
  const [jam] = useState(() => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date()))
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
      <div className="wa-chat" aria-label={`Pratinjau pesan WhatsApp ke ${v.nama}`}>
        <div className="wa-kepala" aria-hidden="true">
          <i className="bi bi-arrow-left" />
          <span className="wa-avatar">{inisial(v.nama)}</span>
          <span className="wa-nama"><strong>{v.nama || 'Mitra'}</strong><small>{v.bank}</small></span>
          <i className="bi bi-three-dots-vertical" />
        </div>
        <div className="wa-isi">
          <div className="wa-gelembung">
            <p className="wa-teks">{tebalWA(pesan)}</p>
            <span className="wa-waktu">{jam}<i className="bi bi-check2-all" aria-hidden="true" /></span>
          </div>
        </div>
      </div>
      <div className="kirim-voucher-aksi">
        <button type="button" className="btn-kedua" onClick={salin}>
          <Ikon nama={tersalin ? 'tersalin' : 'salin'} />{tersalin ? 'Tersalin' : 'Salin pesan'}
        </button>
        <TombolWA pesan={pesan} label="Kirim WA" />
      </div>
    </section>
  )
}
