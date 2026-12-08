import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Kuitansi } from '../lib/types'
import { useData } from '../lib/useData'

export default function KuitansiPage() {
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error, muat } = useData<Kuitansi[]>(`/kuitansi?${q}`)
  const [gagal, setGagal] = useState('')
  const hapus = async (x: Kuitansi) => {
    if (!confirm(`Hapus kuitansi ${x.nomor} (${x.nama})?`)) return
    setGagal('')
    try { await api.del(`/kuitansi/${x.id}`); await muat() } catch (e) { setGagal((e as Error).message) }
  }
  const total = data?.reduce((s, x) => s + Number(x.jumlah), 0) ?? 0
  const terkait = data?.filter((x) => x.invoice_id).length ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Kuitansi</h1>
        <p>Bukti penerimaan uang. Nomor otomatis, mis. 001/F/KUI/XII/2026.</p>
        <Link to="/kuitansi/baru" className="btn-utama">Buat kuitansi</Link>
      </header>
      <div className="stat-grid">
        <KartuStat ikon="kuitansi" warna="ungu" label="Kuitansi" nilai={`${data?.length ?? 0} dokumen`} />
        <KartuStat ikon="dompet" warna="hijau" label="Uang diterima" nilai={rupiah(total)} />
        <KartuStat ikon="invoice" warna="biru" label="Terkait invoice" nilai={`${terkait} kuitansi`} />
      </div>
      <div className="panel">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / nomor / keperluan"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <div className="ringkas">{data?.length ?? 0} kuitansi · <strong>{rupiah(total)}</strong></div>
        </div>
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data?.length === 0 ? <Kosong>{bulan || cari ? 'Tidak ada kuitansi yang cocok dengan filter.' : 'Belum ada kuitansi. Buat dari halaman invoice, atau klik “Buat kuitansi”.'}</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead><tr><th>Nomor</th><th>Tanggal</th><th>Diterima dari</th><th>Untuk pembayaran</th><th className="angka">Jumlah</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {data?.map((x) => (
                  <tr key={x.id}>
                    <td className="mono kartu-judul"><Link className="tautan" to={`/kuitansi/${x.id}`}>{x.nomor}</Link></td>
                    <td className="nowrap" data-label="Tanggal">{tanggalIndo(x.tanggal)}</td>
                    <td data-label="Diterima dari">{x.nama}</td>
                    <td data-label="Untuk"><span>{x.untuk_pembayaran}{x.nomor_invoice && <div className="sub mono">{x.nomor_invoice}</div>}</span></td>
                    <td className="angka" data-label="Jumlah">{rupiah(x.jumlah)}</td>
                    <td className="kolom-aksi"><AksiBaris dasar={`/kuitansi/${x.id}`} nama={`kuitansi ${x.nomor}`} onHapus={() => hapus(x)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
