import { Link, useParams } from 'react-router-dom'
import DialogDokumen from '../components/DialogDokumen'
import Ikon from '../components/Ikon'
import InvoiceDok from '../dokumen/InvoiceDok'
import { Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { angsuranBerikut, jadwalAngsuran, LABEL_STATUS } from '../lib/angsuran'
import { cetak } from '../lib/cetak'
import { useNotifikasi } from '../lib/notifikasi'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Invoice, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'
import { statusInvoice } from './InvoicePage'

/** Pop-up detail invoice, dibuka dari daftar invoice lewat alamat /invoice/:id */
export default function InvoiceDetail({ onTutup, onBerubah }: { onTutup: () => void; onBerubah: () => void }) {
  const { id } = useParams()
  const { data: inv, error } = useData<Invoice>(`/invoice/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const aksi = useAksi()
  const { beritahu, konfirmasi } = useNotifikasi()

  if (error || !inv || !set) {
    return (
      <DialogDokumen judul="Invoice" onTutup={onTutup}>
        {error ? <p className="pesan-error">{error}</p> : <p className="catatan">Memuat…</p>}
      </DialogDokumen>
    )
  }

  const total = Number(inv.total), dibayar = Number(inv.dibayar)
  const jadwal = inv.angsuran_kali && inv.angsuran_mulai ? jadwalAngsuran(total, inv.angsuran_kali, inv.angsuran_mulai, dibayar) : []
  const berikut = angsuranBerikut(jadwal)
  const lunasKe = jadwal.filter((a) => a.status === 'lunas').length
  const terlambat = jadwal.filter((a) => a.status === 'terlambat').length
  const persenBayar = total > 0 ? Math.min(100, Math.round((dibayar / total) * 100)) : 0

  // Mengikuti nama file contoh: "001_F_INV_XII_2026 - Nama- Lokasi"
  const namaFile = `${inv.nomor.replaceAll('/', '_')} - ${inv.nama}${inv.lokasi ? `- ${inv.lokasi}` : ''}`
  const hapus = async () => {
    const ya = await konfirmasi({ judul: 'Hapus invoice?', pesan: <>Invoice <strong>{inv.nomor}</strong> ({inv.nama}) akan dihapus. Kuitansi yang terkait tetap ada, tapi tidak lagi terhubung.</> })
    if (!ya || !(await aksi.jalankan(() => api.del(`/invoice/${inv.id}`)))) return
    beritahu('Invoice dihapus', `${inv.nomor} · ${inv.nama}`)
    onBerubah()
    onTutup()
  }

  return (
    <DialogDokumen
      judul={<span className="mono">{inv.nomor}</span>}
      sub={<>{inv.sapaan} {inv.nama} · {rupiah(inv.total)} {statusInvoice(inv)}</>}
      onTutup={onTutup}
      aksi={<>
        <button className="btn-utama" onClick={() => cetak(namaFile)}><Ikon nama="pdf" />Cetak / PDF</button>
        {/* Kasbon: tombol bayar ada di panel jadwal angsuran */}
        {!jadwal.length && <Link className="btn-kedua" to={`/kuitansi/baru?invoice=${inv.id}`}><Ikon nama="kuitansi" />Buat kuitansi</Link>}
        <Link className="btn-kedua" to={`/invoice/${inv.id}/ubah`}><Ikon nama="ubah" />Ubah</Link>
        <button className="btn-kedua btn-bahaya" onClick={hapus}><Ikon nama="hapus" />Hapus</button>
      </>}>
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
    </DialogDokumen>
  )
}
