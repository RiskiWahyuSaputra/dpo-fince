import { useState } from 'react'
import { Link } from 'react-router-dom'
import GrafikBulanan, { NAMA_BULAN_PANJANG, type BarisBulan } from '../components/GrafikBulanan'
import Ikon from '../components/Ikon'
import { KartuStat, Kosong } from '../components/ui'
import { rupiah, tanggalIndo } from '../lib/format'
import { useData } from '../lib/useData'

type Rekap = {
  tahun: number
  tahun_tersedia: number[]
  ringkasan: {
    jumlah_invoice: number; tagihan: number; dibayar: number; sisa: number; lunas: number; belum_lunas: number
    jumlah_kuitansi: number; diterima: number; kuitansi_lepas: number
  }
  bulanan: BarisBulan[]
  belum_lunas: { id: number; nomor: string; tanggal: string; sapaan: string; nama: string; lokasi: string; total: number; dibayar: number; sisa: number }[]
  kuitansi_terbaru: { id: number; nomor: string; tanggal: string; nama: string; jumlah: number; untuk_pembayaran: string }[]
}

export default function DashboardPage() {
  const [tahun, setTahun] = useState(new Date().getFullYear())
  const { data, error } = useData<Rekap>(`/rekap?tahun=${tahun}`)
  const r = data?.ringkasan
  const persen = r && r.tagihan > 0 ? Math.round((r.dibayar / r.tagihan) * 100) : 0

  return (
    <section>
      <header className="page-head">
        <h1>Dashboard</h1>
        <p>Rekap invoice dan kuitansi tahun {tahun}.</p>
        <label className="field pilih-tahun">
          <span className="sr-only">Tahun</span>
          <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))}>
            {(data?.tahun_tersedia ?? [tahun]).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </header>
      {error && <p className="pesan-error">{error}</p>}

      <div className="stat-grid">
        <KartuStat ikon="invoice" warna="ungu" label={`Tagihan · ${r?.jumlah_invoice ?? 0} invoice`} nilai={rupiah(r?.tagihan ?? 0)} />
        <KartuStat ikon="cek" warna="hijau" label={`Sudah dibayar · ${persen}%`} nilai={rupiah(r?.dibayar ?? 0)} />
        <KartuStat ikon="jam" warna="merah" label={`Sisa · ${r?.belum_lunas ?? 0} belum lunas`} nilai={rupiah(r?.sisa ?? 0)} />
        <KartuStat ikon="kuitansi" warna="biru" label={`Diterima · ${r?.jumlah_kuitansi ?? 0} kuitansi`} nilai={rupiah(r?.diterima ?? 0)} />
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
                    <span className="daftar-ikon stat-hijau"><Ikon nama="kuitansi" /></span>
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
          <h2 className="judul-panel">Rekap bulanan {tahun}</h2>
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead>
                <tr><th>Bulan</th><th className="angka">Invoice</th><th className="angka">Tagihan</th><th className="angka">Kuitansi</th><th className="angka">Uang diterima</th></tr>
              </thead>
              <tbody>
                {data?.bulanan.map((b) => (
                  <tr key={b.bulan} className={b.jumlah_invoice + b.jumlah_kuitansi === 0 ? 'baris-kosong' : undefined}>
                    <td className="kartu-judul">{NAMA_BULAN_PANJANG[b.bulan - 1]}</td>
                    <td className="angka" data-label="Invoice">{b.jumlah_invoice}</td>
                    <td className="angka" data-label="Tagihan">{rupiah(b.tagihan)}</td>
                    <td className="angka" data-label="Kuitansi">{b.jumlah_kuitansi}</td>
                    <td className="angka" data-label="Uang diterima">{rupiah(b.diterima)}</td>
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
