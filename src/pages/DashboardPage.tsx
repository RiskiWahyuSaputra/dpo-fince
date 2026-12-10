import { useState } from 'react'
import { Link } from 'react-router-dom'
import GrafikBulanan, { NAMA_BULAN_PANJANG, type BarisBulan } from '../components/GrafikBulanan'
import Ikon, { type NamaIkon } from '../components/Ikon'
import { KartuStat, Kosong } from '../components/ui'
import { useAuth } from '../lib/auth'
import { persen, rupiah, tanggalIndo } from '../lib/format'
import { useData } from '../lib/useData'

type Rekap = {
  tahun: number
  tahun_tersedia: number[]
  ringkasan: {
    jumlah_invoice: number; tagihan: number; dibayar: number; sisa: number; lunas: number; belum_lunas: number
    jumlah_kuitansi: number; diterima: number; kuitansi_lepas: number
    jumlah_voucher: number; laba_voucher: number; saldo_voucher: number; ditransfer_voucher: number
  }
  bulanan: (BarisBulan & { jumlah_voucher: number; laba_voucher: number })[]
  belum_lunas: { id: number; nomor: string; tanggal: string; sapaan: string; nama: string; lokasi: string; total: number; dibayar: number; sisa: number }[]
  kuitansi_terbaru: { id: number; nomor: string; tanggal: string; nama: string; jumlah: number; untuk_pembayaran: string }[]
  voucher_terbaru: { id: number; tanggal: string; nama: string; bank: string; jumlah: number; admin_fee_persen: number; laba: number }[]
}

const AKSES_CEPAT: { ke: string; ikon: NamaIkon; warna: string; judul: string; ket: string }[] = [
  { ke: '/invoice/baru', ikon: 'invoice', warna: 'stat-ungu', judul: 'Buat invoice', ket: 'Tagihan ke mitra' },
  { ke: '/kuitansi/baru', ikon: 'kuitansi', warna: 'stat-biru', judul: 'Buat kuitansi', ket: 'Bukti terima uang' },
  { ke: '/tukar-voucher/baru', ikon: 'voucher', warna: 'stat-hijau', judul: 'Tukar voucher', ket: 'Catat penukaran saldo' },
]

/** Judul bagian dashboard + tautan ke menunya */
function JudulBagian({ judul, ke, label }: { judul: string; ke: string; label: string }) {
  return (
    <div className="bagian-judul">
      <h2>{judul}</h2>
      <Link className="tautan" to={ke}>{label} <Ikon nama="panah" /></Link>
    </div>
  )
}

export default function DashboardPage() {
  const { pengguna } = useAuth()
  const [tahun, setTahun] = useState(new Date().getFullYear())
  const { data, error } = useData<Rekap>(`/rekap?tahun=${tahun}`)
  const r = data?.ringkasan
  const persenBayar = r && r.tagihan > 0 ? Math.round((r.dibayar / r.tagihan) * 100) : 0

  return (
    <section>
      <header className="page-head">
        <h1>Dashboard</h1>
        <p>Halo, {pengguna?.nama ?? ''}. Ringkasan invoice, kuitansi, dan tukar voucher tahun {tahun}.</p>
        <label className="field pilih-tahun">
          <span className="sr-only">Tahun</span>
          <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))}>
            {(data?.tahun_tersedia ?? [tahun]).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </header>
      {error && <p className="pesan-error">{error}</p>}

      <nav className="akses-cepat" aria-label="Akses cepat">
        {AKSES_CEPAT.map((a) => (
          <Link key={a.ke} to={a.ke} className="akses-kartu">
            <span className={`stat-ikon ${a.warna}`}><Ikon nama={a.ikon} /></span>
            <span><strong>{a.judul}</strong><small>{a.ket}</small></span>
            <Ikon nama="tambah" />
          </Link>
        ))}
      </nav>

      <JudulBagian judul="Invoice & Kuitansi" ke="/invoice" label="Buka invoice" />
      <div className="stat-grid">
        <KartuStat ikon="invoice" warna="ungu" label={`Tagihan · ${r?.jumlah_invoice ?? 0} invoice`} nilai={rupiah(r?.tagihan ?? 0)} />
        <KartuStat ikon="cek" warna="hijau" label={`Sudah dibayar · ${persenBayar}%`} nilai={rupiah(r?.dibayar ?? 0)} />
        <KartuStat ikon="jam" warna="merah" label={`Sisa · ${r?.belum_lunas ?? 0} belum lunas`} nilai={rupiah(r?.sisa ?? 0)} />
        <KartuStat ikon="kuitansi" warna="biru" label={`Diterima · ${r?.jumlah_kuitansi ?? 0} kuitansi`} nilai={rupiah(r?.diterima ?? 0)} />
      </div>

      <JudulBagian judul="Tukar Voucher" ke="/tukar-voucher" label="Buka tukar voucher" />
      <div className="stat-grid">
        <KartuStat ikon="voucher" warna="ungu" label="Transaksi" nilai={`${r?.jumlah_voucher ?? 0} penukaran`} />
        <KartuStat ikon="dompet" warna="biru" label="Saldo voucher" nilai={rupiah(r?.saldo_voucher ?? 0)} />
        <KartuStat ikon="transfer" warna="merah" label="Ditransfer" nilai={rupiah(r?.ditransfer_voucher ?? 0)} />
        <KartuStat ikon="laba" warna="hijau" label="Laba admin fee" nilai={rupiah(r?.laba_voucher ?? 0)} />
      </div>

      <div className="dashboard-grid">
        <section className="panel dashboard-lebar">
          <h2 className="judul-panel">Tagihan dan uang diterima per bulan</h2>
          {data && <GrafikBulanan data={data.bulanan} />}
        </section>

        <section className="panel">
          <div className="judul-baris">
            <h2 className="judul-panel">Tagihan belum lunas</h2>
            <Link className="tautan" to="/invoice">Semua invoice <Ikon nama="panah" /></Link>
          </div>
          {data?.belum_lunas.length === 0 ? <Kosong>Semua invoice sudah lunas.</Kosong> : (
            <ul className="daftar-ringkas">
              {data?.belum_lunas.map((x) => (
                <li key={x.id}>
                  <Link to={`/invoice/${x.id}`}>
                    <span className="daftar-ikon stat-merah"><Ikon nama="invoice" /></span>
                    <span className="daftar-isi">
                      <strong>{x.sapaan} {x.nama}</strong>
                      <small className="mono">{x.nomor} · {tanggalIndo(x.tanggal)}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.sisa)}</strong>
                      <small>dari {rupiah(x.total)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="judul-baris">
            <h2 className="judul-panel">Kuitansi terbaru</h2>
            <Link className="tautan" to="/kuitansi">Semua kuitansi <Ikon nama="panah" /></Link>
          </div>
          {data?.kuitansi_terbaru.length === 0 ? <Kosong>Belum ada kuitansi.</Kosong> : (
            <ul className="daftar-ringkas">
              {data?.kuitansi_terbaru.map((x) => (
                <li key={x.id}>
                  <Link to={`/kuitansi/${x.id}`}>
                    <span className="daftar-ikon stat-biru"><Ikon nama="kuitansi" /></span>
                    <span className="daftar-isi">
                      <strong>{x.nama}</strong>
                      <small>{x.untuk_pembayaran}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.jumlah)}</strong>
                      <small>{tanggalIndo(x.tanggal)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel dashboard-lebar">
          <div className="judul-baris">
            <h2 className="judul-panel">Tukar voucher terbaru</h2>
            <Link className="tautan" to="/tukar-voucher">Semua tukar voucher <Ikon nama="panah" /></Link>
          </div>
          {data?.voucher_terbaru.length === 0 ? <Kosong>Belum ada tukar voucher.</Kosong> : (
            <ul className="daftar-ringkas daftar-dua-kolom">
              {data?.voucher_terbaru.map((x) => (
                <li key={x.id}>
                  <Link to="/tukar-voucher">
                    <span className="daftar-ikon stat-hijau"><Ikon nama="voucher" /></span>
                    <span className="daftar-isi">
                      <strong>{x.nama}</strong>
                      <small>{x.bank} · {tanggalIndo(x.tanggal)}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.jumlah)}</strong>
                      <small className="teks-laba">laba {rupiah(x.laba)} · {persen(x.admin_fee_persen)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel dashboard-lebar">
          <h2 className="judul-panel">Rekap bulanan {tahun}</h2>
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead>
                <tr>
                  <th>Bulan</th><th className="angka">Invoice</th><th className="angka">Tagihan</th><th className="angka">Kuitansi</th>
                  <th className="angka">Uang diterima</th><th className="angka">Tukar voucher</th><th className="angka">Laba admin fee</th>
                </tr>
              </thead>
              <tbody>
                {data?.bulanan.map((b) => (
                  <tr key={b.bulan} className={b.jumlah_invoice + b.jumlah_kuitansi + b.jumlah_voucher === 0 ? 'baris-kosong' : undefined}>
                    <td className="kartu-judul">{NAMA_BULAN_PANJANG[b.bulan - 1]}</td>
                    <td className="angka" data-label="Invoice">{b.jumlah_invoice}</td>
                    <td className="angka" data-label="Tagihan">{rupiah(b.tagihan)}</td>
                    <td className="angka" data-label="Kuitansi">{b.jumlah_kuitansi}</td>
                    <td className="angka" data-label="Uang diterima">{rupiah(b.diterima)}</td>
                    <td className="angka" data-label="Tukar voucher">{b.jumlah_voucher}</td>
                    <td className="angka" data-label="Laba admin fee">{rupiah(b.laba_voucher)}</td>
                  </tr>
                ))}
              </tbody>
              {r && (
                <tfoot>
                  <tr>
                    <td className="baris-total">Total</td>
                    <td className="angka" data-label="Invoice">{r.jumlah_invoice}</td>
                    <td className="angka" data-label="Tagihan">{rupiah(r.tagihan)}</td>
                    <td className="angka" data-label="Kuitansi">{r.jumlah_kuitansi}</td>
                    <td className="angka" data-label="Uang diterima">{rupiah(r.diterima)}</td>
                    <td className="angka" data-label="Tukar voucher">{r.jumlah_voucher}</td>
                    <td className="angka" data-label="Laba admin fee">{rupiah(r.laba_voucher)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {r && r.kuitansi_lepas > 0 && <p className="catatan">{r.kuitansi_lepas} kuitansi tidak terkait invoice; uangnya ikut dihitung di "Uang diterima" tapi tidak mengurangi sisa tagihan.</p>}
        </section>
      </div>
    </section>
  )
}
