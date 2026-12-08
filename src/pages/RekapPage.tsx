import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Kosong, Pesan } from '../components/ui'
import { bulanIni, namaBulan, persen, rupiah, tanggalIndo } from '../lib/format'
import { useData } from '../lib/useData'

type Rekap = {
  bulan: string
  penjualan: { id: number; tanggal: string; no_fppk: string; nama: string; kode_drm: string | null; paket: string | null; persen: number; nilai_kepemilikan: number }[]
  cash_in: { id: number; tanggal: string; nama: string; kode_drm: string | null; nominal: number; keterangan: string }[]
  total: { persen: number; nilai: number; cash_in: number }
  per_cabang: { kode_drm: string; cabang: string; jumlah: number; persen: number; nilai: number; cash_in: number }[]
}

export default function RekapPage() {
  const [bulan, setBulan] = useState(bulanIni())
  const { data: r, error } = useData<Rekap>(bulan ? `/rekap?bulan=${bulan}` : null)

  return (
    <section>
      <header className="page-head">
        <h1>Rekap Penjualan &amp; Cash In</h1>
        <p>{bulan ? namaBulan(bulan) : 'Pilih bulan'}</p>
        <a className="btn-kedua" href={bulan ? `/api/rekap/excel?bulan=${bulan}` : undefined} download>Unduh Excel</a>
      </header>

      <div className="form-baris" style={{ marginBottom: 16 }}>
        <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
      </div>
      <Pesan error={error} />

      {r && (
        <>
          <div className="kartu-grid">
            <div className="kartu"><span>Kemitraan baru</span><strong>{r.penjualan.length}</strong></div>
            <div className="kartu"><span>Total persentase</span><strong>{persen(r.total.persen)}</strong></div>
            <div className="kartu"><span>Nilai penjualan</span><strong>{rupiah(r.total.nilai)}</strong></div>
            <div className="kartu"><span>Cash in</span><strong>{rupiah(r.total.cash_in)}</strong></div>
          </div>

          <div className="rekap-grid">
            <div className="panel">
              <h2 className="judul-panel">Rekap penjualan</h2>
              {r.penjualan.length === 0 ? <Kosong>Tidak ada kemitraan di bulan ini.</Kosong> : (
                <div className="tabel-wrap">
                  <table className="tabel">
                    <thead><tr><th>No</th><th>No FPPK</th><th>Nama</th><th>Kode DRM</th><th className="angka">Persen</th></tr></thead>
                    <tbody>
                      {r.penjualan.map((p, i) => (
                        <tr key={p.id}>
                          <td>{i + 1}</td>
                          <td className="mono">{p.no_fppk}</td>
                          <td><Link to={`/kemitraan/${p.id}`} className="tautan">{p.nama}</Link></td>
                          <td className="mono">{p.kode_drm}</td>
                          <td className="angka">{persen(p.persen)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot><tr><td colSpan={4}>Jumlah</td><td className="angka">{persen(r.total.persen)}</td></tr></tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="panel">
              <h2 className="judul-panel">Rekap cash in</h2>
              {r.cash_in.length === 0 ? <Kosong>Tidak ada cash in di bulan ini.</Kosong> : (
                <div className="tabel-wrap">
                  <table className="tabel">
                    <thead><tr><th>No</th><th>Tanggal</th><th>Nama</th><th>Kode DRM</th><th className="angka">Nominal</th></tr></thead>
                    <tbody>
                      {r.cash_in.map((c, i) => (
                        <tr key={c.id}>
                          <td>{i + 1}</td>
                          <td>{tanggalIndo(c.tanggal)}</td>
                          <td>{c.nama}</td>
                          <td className="mono">{c.kode_drm}</td>
                          <td className="angka">{rupiah(c.nominal)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot><tr><td colSpan={4}>Jumlah</td><td className="angka">{rupiah(r.total.cash_in)}</td></tr></tfoot>
                  </table>
                </div>
              )}
            </div>
          </div>

          {r.per_cabang.length > 0 && (
            <div className="panel" style={{ marginTop: 16 }}>
              <h2 className="judul-panel">Per cabang</h2>
              <div className="tabel-wrap">
                <table className="tabel">
                  <thead><tr><th>Kode DRM</th><th>Cabang</th><th className="angka">Kemitraan</th><th className="angka">Persen</th><th className="angka">Nilai penjualan</th><th className="angka">Cash in</th></tr></thead>
                  <tbody>
                    {r.per_cabang.map((c) => (
                      <tr key={c.kode_drm}>
                        <td className="mono">{c.kode_drm}</td><td>{c.cabang}</td>
                        <td className="angka">{c.jumlah}</td><td className="angka">{persen(c.persen)}</td>
                        <td className="angka">{rupiah(c.nilai)}</td><td className="angka">{rupiah(c.cash_in)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
