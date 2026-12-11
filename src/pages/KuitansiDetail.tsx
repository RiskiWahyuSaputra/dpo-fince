import { Link, useParams } from 'react-router-dom'
import DialogDokumen from '../components/DialogDokumen'
import Ikon from '../components/Ikon'
import TombolWA from '../components/TombolWA'
import KuitansiDok from '../dokumen/KuitansiDok'
import { Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { cetak } from '../lib/cetak'
import { rupiah, tanggalIndo } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import type { Kuitansi, Pengaturan } from '../lib/types'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/useData'
import { pesanKuitansi } from '../lib/wa'

/** Pop-up detail kuitansi, dibuka dari daftar kuitansi lewat alamat /kuitansi/:id */
export default function KuitansiDetail({ onTutup, onBerubah }: { onTutup: () => void; onBerubah: () => void }) {
  const { id } = useParams()
  const { data: k, error } = useData<Kuitansi>(`/kuitansi/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const aksi = useAksi()
  const { bisa } = useAuth()
  const { beritahu, konfirmasi } = useNotifikasi()

  if (error || !k || !set) {
    return (
      <DialogDokumen judul="Kuitansi" onTutup={onTutup}>
        {error ? <p className="pesan-error">{error}</p> : <p className="catatan">Memuat…</p>}
      </DialogDokumen>
    )
  }

  // Mengikuti nama file contoh: "261030_KW192_Nama"
  const namaFile = `${k.tanggal.slice(2).replaceAll('-', '')}_KW${k.nomor_urut}_${k.nama}`
  const hapus = async () => {
    const ya = await konfirmasi({ judul: 'Hapus kuitansi?', pesan: <>Kuitansi <strong>{k.nomor}</strong> ({k.nama}, {rupiah(k.jumlah)}) akan dipindah ke tempat sampah dan masih bisa dipulihkan admin selama 30 hari.</> })
    if (!ya || !(await aksi.jalankan(() => api.del(`/kuitansi/${k.id}`)))) return
    beritahu('Kuitansi dihapus', `${k.nomor} · ${k.nama}`)
    onBerubah()
    onTutup()
  }

  return (
    <DialogDokumen
      judul={<span className="mono">{k.nomor}</span>}
      sub={<>
        {k.nama} · {rupiah(k.jumlah)} · {tanggalIndo(k.tanggal)}
        {k.invoice_id && <> · untuk <Link className="tautan" to={`/invoice/${k.invoice_id}`}>{k.nomor_invoice}</Link></>}
      </>}
      onTutup={onTutup}
      aksi={<>
        <button className="btn-utama" onClick={() => cetak(namaFile)}><Ikon nama="pdf" />Cetak / PDF</button>
        <TombolWA nomor={k.telepon_invoice} pesan={pesanKuitansi(k, set)} label="Kirim WA" />
        {bisa('kuitansi.kelola') && <Link className="btn-kedua" to={`/kuitansi/${k.id}/ubah`}><Ikon nama="ubah" />Ubah</Link>}
        {bisa('kuitansi.hapus') && <button className="btn-kedua btn-bahaya" onClick={hapus}><Ikon nama="hapus" />Hapus</button>}
      </>}>
      <Pesan error={aksi.error} />
      <KuitansiDok set={set} d={k} />
    </DialogDokumen>
  )
}
