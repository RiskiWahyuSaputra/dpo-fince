import Ikon from './Ikon'
import { nomorWA, tautanWA } from '../lib/wa'

/** Tautan wa.me berisi pesan siap kirim; tanpa nomor WhatsApp membuka pilihan kontak */
export default function TombolWA({ nomor, pesan, label, kelas = 'btn-kedua' }: { nomor?: string | null; pesan: string; label: string; kelas?: string }) {
  const ada = nomorWA(nomor)
  return (
    <a className={`${kelas} btn-wa`} href={tautanWA(nomor, pesan)} target="_blank" rel="noopener noreferrer"
      title={ada ? `Kirim lewat WhatsApp ke ${nomor}` : 'Nomor WhatsApp belum diisi: pilih kontak di WhatsApp'}>
      <Ikon nama="whatsapp" />{label}
    </a>
  )
}
