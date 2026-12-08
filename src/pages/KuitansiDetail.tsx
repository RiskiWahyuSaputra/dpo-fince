import { Link, useNavigate, useParams } from 'react-router-dom'
import KuitansiDok from '../dokumen/KuitansiDok'
import { Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { cetak } from '../lib/cetak'
import { rupiah } from '../lib/format'
import type { Kuitansi, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

export default function KuitansiDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: k, error } = useData<Kuitansi>(`/kuitansi/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const aksi = useAksi()

  if (error) return <p className="pesan-error">{error}</p>
  if (!k || !set) return <p className="catatan">Memuat…</p>

  // Mengikuti nama file contoh: "261030_KW192_Nama"
  const namaFile = `${k.tanggal.slice(2).replaceAll('-', '')}_KW${k.nomor_urut}_${k.nama}`
  const hapus = async () => {
    if (!confirm(`Hapus kuitansi ${k.nomor}?`)) return
    if (await aksi.jalankan(() => api.del(`/kuitansi/${k.id}`))) nav('/kuitansi')
  }

  return (
    <section>
      <header className="page-head layar-saja">
        <h1 className="mono">{k.nomor}</h1>
        <p>
          {k.nama} · {rupiah(k.jumlah)}
          {k.invoice_id && <> · untuk <Link className="tautan" to={`/invoice/${k.invoice_id}`}>{k.nomor_invoice}</Link></>}
        </p>
        <div className="aksi-kepala">
          <button className="btn-utama" onClick={() => cetak(namaFile)}>Cetak / Simpan PDF</button>
          <Link className="btn-kedua" to={`/kuitansi/${k.id}/ubah`}>Ubah</Link>
          <button className="btn-kedua btn-bahaya" onClick={hapus}>Hapus</button>
        </div>
      </header>
      <Pesan error={aksi.error} />
      <KuitansiDok set={set} d={k} />
    </section>
  )
}
