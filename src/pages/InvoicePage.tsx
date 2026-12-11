import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import DialogEkspor from '../components/DialogEkspor'
import Ikon from '../components/Ikon'
import Paginasi from '../components/Paginasi'
import ProgresAngsuran from '../components/ProgresAngsuran'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { infoTagihan, type InfoTagihan } from '../lib/tagihan'
import { rupiah, tanggalPendek } from '../lib/format'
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

const labelTerlambat = <span className="label-merah">Terlambat</span>

/** Status invoice; kasbon menampilkan angsuran lunas (mis. 2/6); tanda terlambat bila lewat jatuh tempo */
export function statusInvoice(x: Invoice) {
  const t = infoTagihan(x)
  const dasar = !t.kasbon || t.kondisi === 'lunas'
    ? statusBayar(t.total, t.dibayar)
    : <span className={t.jadwal.some((a) => a.status === 'lunas') ? 'label-kuning' : 'label-abu'}>Angsuran {t.jadwal.filter((a) => a.status === 'lunas').length}/{t.jadwal.length}</span>
  return t.terlambat ? <span className="status-angsuran">{dasar}{labelTerlambat}</span> : dasar
}

/** Kolom status di daftar: kasbon sebagai progress bar angsuran, invoice biasa sebagai label */
function kolomStatus(t: InfoTagihan) {
  if (t.kasbon) return <ProgresAngsuran ringkas jadwal={t.jadwal} />
  const dasar = statusBayar(t.total, t.dibayar)
  return t.terlambat ? <span className="status-angsuran">{dasar}{labelTerlambat}</span> : dasar
}

type Saring = 'semua' | 'belum' | 'sebagian' | 'lunas' | 'kasbon' | 'terlambat'
const SARING: { k: Saring; label: string; cocok: (t: InfoTagihan) => boolean }[] = [
  { k: 'semua', label: 'Semua', cocok: () => true },
  { k: 'belum', label: 'Belum dibayar', cocok: (t) => t.kondisi === 'belum' },
  { k: 'sebagian', label: 'Sebagian', cocok: (t) => t.kondisi === 'sebagian' },
  { k: 'lunas', label: 'Lunas', cocok: (t) => t.kondisi === 'lunas' },
  { k: 'kasbon', label: 'Kasbon', cocok: (t) => t.kasbon },
  { k: 'terlambat', label: 'Terlambat', cocok: (t) => t.terlambat },
]

type Urutan = 'terbaru' | 'terlama' | 'sisa' | 'tempo'
const URUTAN: { k: Urutan; label: string }[] = [
  { k: 'terbaru', label: 'Terbaru' },
  { k: 'terlama', label: 'Terlama' },
  { k: 'sisa', label: 'Sisa tagihan terbesar' },
  { k: 'tempo', label: 'Jatuh tempo terdekat' },
]
const bandingkan: Record<Urutan, (a: Baris, b: Baris) => number> = {
  terbaru: () => 0, // urutan dari server sudah terbaru dulu
  terlama: (a, b) => a.x.tanggal.localeCompare(b.x.tanggal) || a.x.nomor_urut - b.x.nomor_urut,
  sisa: (a, b) => b.t.sisa - a.t.sisa,
  tempo: (a, b) => (a.t.jatuhTempo ?? '9999').localeCompare(b.t.jatuhTempo ?? '9999'),
}
type Baris = { x: Invoice; t: InfoTagihan }

export default function InvoicePage() {
  const { bisa } = useAuth()
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const [sp] = useSearchParams()
  const [saring, setSaring] = useState<Saring>(() => SARING.find((x) => x.k === sp.get('status'))?.k ?? 'semua')
  const [urutan, setUrutan] = useState<Urutan>('terbaru')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error, muat } = useData<Invoice[]>(`/invoice?${q}`)
  const [gagal, setGagal] = useState('')
  const { id: dilihat } = useParams()
  const tutupDetail = useTutupDetail('/invoice')
  const { beritahu, konfirmasi } = useNotifikasi()
  const hapus = async (x: Invoice) => {
    const ya = await konfirmasi({ judul: 'Hapus invoice?', pesan: <>Invoice <strong>{x.nomor}</strong> ({x.nama}) akan dipindah ke tempat sampah (bisa dipulihkan 30 hari). Kuitansi yang terkait tetap ada; tautannya kembali bila invoice dipulihkan.</> })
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
  const semua = useMemo(() => (data ?? []).map((x) => ({ x, t: infoTagihan(x) })), [data])
  const jumlahPer = useMemo(() => Object.fromEntries(SARING.map((s) => [s.k, semua.filter((b) => s.cocok(b.t)).length])) as Record<Saring, number>, [semua])
  const tampil = useMemo(() => {
    const cocok = SARING.find((s) => s.k === saring)!.cocok
    return semua.filter((b) => cocok(b.t)).sort(bandingkan[urutan])
  }, [semua, saring, urutan])
  const totalTampil = tampil.reduce((s, b) => s + b.t.total, 0)
  const pag = usePaginasi(data ? tampil : null, `${q}|${saring}|${urutan}`)
  const lunas = data?.filter((x) => Number(x.dibayar) >= Number(x.total) && Number(x.total) > 0).length ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Invoice</h1>
        <p>Tagihan ke mitra. Nomor otomatis, mis. 001/F/INV/XII/2026.</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu="/invoice" judul="rekap invoice" bulanAwal={bulan} />
          {bisa('invoice.kelola') && <Link to="/invoice/baru" className="btn-utama"><Ikon nama="tambah" />Buat invoice</Link>}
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
          <Field label="Urutkan">
            <select value={urutan} onChange={(e) => setUrutan(e.target.value as Urutan)}>
              {URUTAN.map((u) => <option key={u.k} value={u.k}>{u.label}</option>)}
            </select>
          </Field>
          <div className="ringkas"><span>{tampil.length} invoice<span className="titik"> ·</span></span><strong>{rupiah(totalTampil)}</strong></div>
        </div>
        <div className="saring-status" role="group" aria-label="Saring status invoice">
          {SARING.map((s) => (
            <button key={s.k} type="button" className={`chip${s.k === 'terlambat' ? ' chip-merah' : ''}`} aria-pressed={saring === s.k} onClick={() => setSaring(s.k)}>
              {s.label}<span className="chip-jumlah">{jumlahPer[s.k]}</span>
            </button>
          ))}
        </div>
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data && tampil.length === 0 ? <Kosong>{bulan || cari || saring !== 'semua' ? 'Tidak ada invoice yang cocok dengan filter.' : 'Belum ada invoice. Klik “Buat invoice” untuk membuat tagihan pertama.'}</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu tabel-invoice">
              <thead><tr><th>Nomor</th><th>Tanggal</th><th>Kepada</th><th className="angka">Total</th><th>Status</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {pag.isi.map(({ x, t }) => (
                  <tr key={x.id}>
                    <td className="mono kartu-judul"><Link className="tautan" to={`/invoice/${x.id}`} state={{ dariDaftar: true }}>{x.nomor}</Link></td>
                    <td className="nowrap" data-label="Tanggal">{tanggalPendek(x.tanggal)}</td>
                    <td data-label="Kepada"><span>{x.sapaan} {x.nama}{(x.lokasi || x.angsuran_kali) && <div className="sub">{[x.angsuran_kali && `Kasbon ${x.angsuran_kali}× angsuran`, x.lokasi].filter(Boolean).join(' · ')}</div>}</span></td>
                    <td className="angka" data-label="Total">
                      <span>{rupiah(x.total)}{t.kondisi === 'sebagian' && <div className="sub">sisa {rupiah(t.sisa)}</div>}</span>
                    </td>
                    <td data-label="Status" className="kolom-status">{kolomStatus(t)}</td>
                    <td className="kolom-aksi">
                      <AksiBaris dasar={`/invoice/${x.id}`} nama={`invoice ${x.nomor}`} jenis="invoice" onHapus={() => hapus(x)}
                        ekstra={t.sisa > 0 && bisa('kuitansi.kelola') && (
                          <Link className="tombol-ikon tombol-bayar" to={`/kuitansi/baru?invoice=${x.id}`}
                            title={t.kasbon && t.berikut ? `Bayar angsuran ke-${t.berikut.ke} (${rupiah(t.ditagih)})` : `Bayar ${rupiah(t.sisa)}`}
                            aria-label={`Catat pembayaran invoice ${x.nomor}`}><Ikon nama="bayar" /><span>Bayar</span></Link>
                        )} />
                    </td>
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
