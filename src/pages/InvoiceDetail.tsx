import { Link, useNavigate, useParams } from 'react-router-dom'
import InvoiceDok from '../dokumen/InvoiceDok'
import { Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { angsuranBerikut, jadwalAngsuran, LABEL_STATUS } from '../lib/angsuran'
import { cetak } from '../lib/cetak'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Invoice, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'
import { statusInvoice } from './InvoicePage'

export default function InvoiceDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: inv, error } = useData<Invoice>(`/invoice/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const aksi = useAksi()

  if (error) return <p className="pesan-error">{error}</p>
  if (!inv || !set) return <p className="catatan">Memuat…</p>

  const total = Number(inv.total), dibayar = Number(inv.dibayar)
  const jadwal = inv.angsuran_kali && inv.angsuran_mulai ? jadwalAngsuran(total, inv.angsuran_kali, inv.angsuran_mulai, dibayar) : []
  const berikut = angsuranBerikut(jadwal)
  const lunasKe = jadwal.filter((a) => a.status === 'lunas').length
  const terlambat = jadwal.filter((a) => a.status === 'terlambat').length
  const persenBayar = total > 0 ? Math.min(100, Math.round((dibayar / total) * 100)) : 0

  // Mengikuti nama file contoh: "001_F_INV_XII_2026 - Nama- Lokasi"
  const namaFile = `${inv.nomor.replaceAll('/', '_')} - ${inv.nama}${inv.lokasi ? `- ${inv.lokasi}` : ''}`
  const hapus = async () => {
    if (!confirm(`Hapus invoice ${inv.nomor}? Kuitansi yang terkait tetap ada, tapi tidak lagi terhubung.`)) return
    if (await aksi.jalankan(() => api.del(`/invoice/${inv.id}`))) nav('/invoice')
  }

  return (
    <section>
      <header className="page-head layar-saja">
        <h1 className="mono">{inv.nomor}</h1>
        <p>{inv.sapaan} {inv.nama} · {rupiah(inv.total)} · {statusInvoice(inv)}</p>
        <div className={jadwal.length ? 'aksi-kepala hapus-sebaris' : 'aksi-kepala'}>
          <button className="btn-utama" onClick={() => cetak(namaFile)}>Cetak / Simpan PDF</button>
          {/* Kasbon: tombol bayar ada di panel jadwal angsuran */}
          {!jadwal.length && <Link className="btn-kedua" to={`/kuitansi/baru?invoice=${inv.id}`}>Buat kuitansi</Link>}
          <Link className="btn-kedua" to={`/invoice/${inv.id}/ubah`}>Ubah</Link>
          <button className="btn-kedua btn-bahaya" onClick={hapus}>Hapus</button>
        </div>
      </header>
      <Pesan error={aksi.error} />
      {jadwal.length > 0 && (
        <div className="panel layar-saja ruang-bawah-panel">
          <div className="angsuran-kepala">
            <div>
              <h2 className="judul-panel">Jadwal angsuran kasbon</h2>
              <p>
                {lunasKe} dari {jadwal.length} angsuran lunas · dibayar {rupiah(Math.min(dibayar, total))} dari {rupiah(total)}
                {terlambat > 0 && <> · <span className="label-merah">{terlambat} terlambat</span></>}
              </p>
            </div>
            {berikut
              ? <Link className="btn-utama" to={`/kuitansi/baru?invoice=${inv.id}`}>Bayar angsuran ke-{berikut.ke}</Link>
              : <span className="label-hijau">Kasbon lunas</span>}
          </div>
          <div className="progres-bayar" role="progressbar" aria-valuenow={persenBayar} aria-valuemin={0} aria-valuemax={100} aria-label="Progres pembayaran">
            <span style={{ width: `${persenBayar}%` }} />
          </div>
          <div className="tabel-wrap"><table className="tabel tabel-kartu">
            <thead><tr><th>Angsuran</th><th>Jatuh tempo</th><th className="angka">Jumlah</th><th className="angka">Terbayar</th><th>Status</th></tr></thead>
            <tbody>
              {jadwal.map((a) => (
                <tr key={a.ke} className={a === berikut ? 'angsuran-berikut' : undefined}>
                  <td className="kartu-judul">Angsuran ke-{a.ke}</td>
                  <td className="nowrap" data-label="Jatuh tempo">{tanggalIndo(a.jatuh_tempo)}</td>
                  <td className="angka" data-label="Jumlah">{rupiah(a.jumlah)}</td>
                  <td className="angka" data-label="Terbayar">{rupiah(a.terbayar)}</td>
                  <td data-label="Status"><span className={LABEL_STATUS[a.status].kelas}>{LABEL_STATUS[a.status].teks}</span></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}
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
