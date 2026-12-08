import { Link, useNavigate, useParams } from 'react-router-dom'
import InvoiceDok from '../dokumen/InvoiceDok'
import { Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { cetak } from '../lib/cetak'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Invoice, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'
import { statusBayar } from './InvoicePage'

export default function InvoiceDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: inv, error } = useData<Invoice>(`/invoice/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const aksi = useAksi()

  if (error) return <p className="pesan-error">{error}</p>
  if (!inv || !set) return <p className="catatan">Memuat…</p>

  // Mengikuti nama file contoh: "036_DR-FAT_INV_X_2026 - Nama- Lokasi"
  const namaFile = `${inv.nomor.replaceAll('/', '_')} - ${inv.nama}${inv.lokasi ? `- ${inv.lokasi}` : ''}`
  const hapus = async () => {
    if (!confirm(`Hapus invoice ${inv.nomor}? Kuitansi yang terkait tetap ada, tapi tidak lagi terhubung.`)) return
    if (await aksi.jalankan(() => api.del(`/invoice/${inv.id}`))) nav('/invoice')
  }

  return (
    <section>
      <header className="page-head layar-saja">
        <h1 className="mono">{inv.nomor}</h1>
        <p>{inv.sapaan} {inv.nama} · {rupiah(inv.total)} · {statusBayar(inv.total, inv.dibayar)}</p>
        <div className="aksi-kepala">
          <button className="btn-utama" onClick={() => cetak(namaFile)}>Cetak / Simpan PDF</button>
          <Link className="btn-kedua" to={`/kuitansi/baru?invoice=${inv.id}`}>Buat kuitansi</Link>
          <Link className="btn-kedua" to={`/invoice/${inv.id}/ubah`}>Ubah</Link>
          <button className="btn-kedua btn-bahaya" onClick={hapus}>Hapus</button>
        </div>
      </header>
      <Pesan error={aksi.error} />
      {inv.kuitansi && inv.kuitansi.length > 0 && (
        <div className="panel layar-saja ruang-bawah-panel">
          <h2 className="judul-panel">Pembayaran diterima</h2>
          <div className="tabel-wrap"><table className="tabel tabel-kartu">
            <tbody>
              {inv.kuitansi.map((k) => (
                <tr key={k.id}>
                  <td className="mono kartu-judul"><Link className="tautan" to={`/kuitansi/${k.id}`}>{k.nomor}</Link></td>
                  <td className="nowrap" data-label="Tanggal">{tanggalIndo(k.tanggal)}</td>
                  <td className="angka" data-label="Jumlah">{rupiah(k.jumlah)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={2}>Sisa tagihan</td><td className="angka" data-label="Sisa tagihan">{rupiah(Math.max(0, inv.total - inv.dibayar))}</td></tr></tfoot>
          </table></div>
        </div>
      )}
      <InvoiceDok set={set} d={inv} />
    </section>
  )
}
