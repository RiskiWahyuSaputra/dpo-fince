import DialogDokumen from '../components/DialogDokumen'
import Ikon from '../components/Ikon'
import KuitansiDok from '../dokumen/KuitansiDok'
import { cetak } from '../lib/cetak'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Kuitansi, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

/** Pop-up berisi semua kuitansi satu penerima, dicetak sekaligus (satu kuitansi per halaman A4) */
export default function KuitansiBanyak({ nama, kuitansi, periode, onTutup }: { nama: string; kuitansi: Kuitansi[]; periode: string; onTutup: () => void }) {
  const { data: set } = useData<Pengaturan>('/pengaturan')
  // Urut terlama dulu, seperti urutan pembayaran
  const urut = [...kuitansi].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.nomor_urut - b.nomor_urut)
  const total = urut.reduce((s, k) => s + Number(k.jumlah), 0)
  const rentang = urut.length > 1 ? `${tanggalIndo(urut[0].tanggal)} – ${tanggalIndo(urut.at(-1)!.tanggal)}` : tanggalIndo(urut[0]?.tanggal ?? '')
  const namaFile = `Kuitansi ${nama} - ${urut.length} lembar${periode ? ` - ${periode}` : ''}`

  return (
    <DialogDokumen
      judul={<>Kuitansi {nama}</>}
      sub={<>{urut.length} kuitansi · {rupiah(total)} · {rentang}</>}
      onTutup={onTutup}
      aksi={<button className="btn-utama" onClick={() => cetak(namaFile)} disabled={!set}><Ikon nama="pdf" />Cetak semua / PDF</button>}>
      {!set ? <p className="catatan">Memuat…</p> : (
        <div className="cetak-banyak">
          {urut.map((k) => <KuitansiDok key={k.id} set={set} d={k} />)}
        </div>
      )}
    </DialogDokumen>
  )
}
