import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DialogEkspor from '../components/DialogEkspor'
import Ikon from '../components/Ikon'
import Paginasi from '../components/Paginasi'
import ProgresAngsuran from '../components/ProgresAngsuran'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { jadwalAngsuran } from '../lib/angsuran'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Invoice } from '../lib/types'
import { useNotifikasi } from '../lib/notifikasi'
import { usePaginasi } from '../lib/paginasi'
import { useData, useTutupDetail } from '../lib/useData'
import InvoiceDetail from './InvoiceDetail'

export function statusBayar(total: number, dibayar: number) {
  if (dibayar <= 0) return <span className="label-abu">Belum dibayar</span>
  if (dibayar < total) return <span className="label-kuning">Dibayar sebagian</span>
  return <span className="label-hijau">Lunas</span>
}

/** Status invoice; kasbon menampilkan angsuran lunas (mis. 2/6) dan tanda terlambat */
export function statusInvoice(x: Invoice) {
  const total = Number(x.total), dibayar = Number(x.dibayar)
  if (!x.angsuran_kali || !x.angsuran_mulai || dibayar >= total) return statusBayar(total, dibayar)
  const j = jadwalAngsuran(total, x.angsuran_kali, x.angsuran_mulai, dibayar)
  const lunas = j.filter((a) => a.status === 'lunas').length
  const telat = j.some((a) => a.status === 'terlambat')
  return (
    <span className="status-angsuran">
      <span className={lunas ? 'label-kuning' : 'label-abu'}>Angsuran {lunas}/{j.length}</span>
      {telat && <span className="label-merah">Terlambat</span>}
    </span>
  )
}

/** Kolom status di daftar: kasbon sebagai progress bar angsuran, invoice biasa sebagai label */
function kolomStatus(x: Invoice) {
  if (!x.angsuran_kali || !x.angsuran_mulai) return statusBayar(Number(x.total), Number(x.dibayar))
  return <ProgresAngsuran ringkas jadwal={jadwalAngsuran(Number(x.total), x.angsuran_kali, x.angsuran_mulai, Number(x.dibayar))} />
}

export default function InvoicePage() {
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error, muat } = useData<Invoice[]>(`/invoice?${q}`)
  const [gagal, setGagal] = useState('')
  const { id: dilihat } = useParams()
  const tutupDetail = useTutupDetail('/invoice')
  const { beritahu, konfirmasi } = useNotifikasi()
  const hapus = async (x: Invoice) => {
    const ya = await konfirmasi({ judul: 'Hapus invoice?', pesan: <>Invoice <strong>{x.nomor}</strong> ({x.nama}) akan dihapus. Kuitansi yang terkait tetap ada, tapi tidak lagi terhubung.</> })
    if (!ya) return
    setGagal('')
    try {
      await api.del(`/invoice/${x.id}`)
      beritahu('Invoice dihapus', `${x.nomor} · ${x.nama}`)
      await muat()
    } catch (e) { setGagal((e as Error).message) }
  }
  const total = data?.reduce((s, x) => s + Number(x.total), 0) ?? 0
  const dibayar = data?.reduce((s, x) => s + Math.min(Number(x.dibayar), Number(x.total)), 0) ?? 0
  const pag = usePaginasi(data, q)
  const lunas = data?.filter((x) => Number(x.dibayar) >= Number(x.total) && Number(x.total) > 0).length ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Invoice</h1>
        <p>Tagihan ke mitra. Nomor otomatis, mis. 001/F/INV/XII/2026.</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu="/invoice" judul="rekap invoice" bulanAwal={bulan} />
          <Link to="/invoice/baru" className="btn-utama"><Ikon nama="tambah" />Buat invoice</Link>
        </div>
      </header>
      <div className="stat-grid">
        <KartuStat ikon="invoice" warna="ungu" label="Invoice" nilai={`${data?.length ?? 0} dokumen`} />
        <KartuStat ikon="dompet" warna="biru" label="Total tagihan" nilai={rupiah(total)} />
        <KartuStat ikon="cek" warna="hijau" label={`Dibayar · ${lunas} lunas`} nilai={rupiah(dibayar)} />
        <KartuStat ikon="jam" warna="merah" label="Sisa tagihan" nilai={rupiah(Math.max(0, total - dibayar))} />
      </div>
      <div className="panel panel-daftar">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / nomor / lokasi"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <div className="ringkas"><span>{data?.length ?? 0} invoice<span className="titik"> ·</span></span><strong>{rupiah(total)}</strong></div>
        </div>
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data?.length === 0 ? <Kosong>{bulan || cari ? 'Tidak ada invoice yang cocok dengan filter.' : 'Belum ada invoice. Klik “Buat invoice” untuk membuat tagihan pertama.'}</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead><tr><th>Nomor</th><th>Tanggal</th><th>Kepada</th><th className="angka">Total</th><th className="angka">Dibayar</th><th>Status</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {pag.isi.map((x) => (
                  <tr key={x.id}>
                    <td className="mono kartu-judul"><Link className="tautan" to={`/invoice/${x.id}`} state={{ dariDaftar: true }}>{x.nomor}</Link></td>
                    <td className="nowrap" data-label="Tanggal">{tanggalIndo(x.tanggal)}</td>
                    <td data-label="Kepada"><span>{x.sapaan} {x.nama}{(x.lokasi || x.angsuran_kali) && <div className="sub">{[x.angsuran_kali && `Kasbon ${x.angsuran_kali}× angsuran`, x.lokasi].filter(Boolean).join(' · ')}</div>}</span></td>
                    <td className="angka" data-label="Total">{rupiah(x.total)}</td>
                    <td className="angka" data-label="Dibayar">{rupiah(x.dibayar)}</td>
                    <td data-label="Status" className="kolom-status">{kolomStatus(x)}</td>
                    <td className="kolom-aksi"><AksiBaris dasar={`/invoice/${x.id}`} nama={`invoice ${x.nomor}`} onHapus={() => hapus(x)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginasi p={pag} satuan="invoice" />
      </div>
      {dilihat && <InvoiceDetail key={dilihat} onTutup={tutupDetail} onBerubah={muat} />}
    </section>
  )
}
