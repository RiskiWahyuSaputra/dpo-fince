import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Kosong, Pesan } from '../components/ui'
import { persen, rupiah, tanggalIndo } from '../lib/format'
import type { Cabang, Kemitraan } from '../lib/types'
import { useData } from '../lib/useData'

export default function KemitraanPage() {
  const [bulan, setBulan] = useState('')
  const [cabang, setCabang] = useState('')
  const [cari, setCari] = useState('')
  const qs = new URLSearchParams()
  if (bulan) qs.set('bulan', bulan)
  if (cabang) qs.set('cabang_id', cabang)
  if (cari.trim()) qs.set('cari', cari.trim())
  const { data, error, memuat } = useData<Kemitraan[]>(`/kemitraan?${qs}`)
  const { data: daftarCabang } = useData<Cabang[]>('/cabang')

  const total = data?.reduce((s, k) => s + k.nilai_kepemilikan, 0) ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Data Kemitraan</h1>
        <p>Daftar mitra beserta nomor FPPK, MOU, dan nilai kepemilikan.</p>
        <Link to="/kemitraan/baru" className="btn-utama">Tambah kemitraan</Link>
      </header>

      <div className="panel">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cabang">
            <select value={cabang} onChange={(e) => setCabang(e.target.value)}>
              <option value="">Semua cabang</option>
              {daftarCabang?.map((c) => <option key={c.id} value={c.id}>{c.kode_drm} · {c.nama}</option>)}
            </select>
          </Field>
          <Field label="Cari"><input type="search" placeholder="Nama, NIK, atau nomor" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
        </div>
        <Pesan error={error} />
        {data && data.length === 0 && !memuat ? (
          <Kosong>Belum ada data. Tambah kemitraan baru, atau impor dari Excel di Pengaturan → Impor Excel.</Kosong>
        ) : (
          <div className="tabel-wrap">
            <table className="tabel">
              <thead>
                <tr>
                  <th>No FPPK</th><th>Tanggal</th><th>Nama mitra</th><th>Paket</th><th>Cabang</th>
                  <th className="angka">Persen</th><th className="angka">Nilai kepemilikan</th><th aria-label="Aksi" />
                </tr>
              </thead>
              <tbody>
                {data?.map((k) => (
                  <tr key={k.id}>
                    <td className="mono">{k.no_fppk}</td>
                    <td className="nowrap">{tanggalIndo(k.tanggal)}</td>
                    <td><Link to={`/kemitraan/${k.id}`} className="tautan">{k.nama}</Link></td>
                    <td>{k.paket && <span className="label-paket">{k.paket}</span>}</td>
                    <td>{k.cabang}{k.kode_drm && <div className="sub mono">{k.kode_drm}</div>}</td>
                    <td className="angka">{persen(k.persen)}</td>
                    <td className="angka">{rupiah(k.nilai_kepemilikan)}</td>
                    <td className="aksi"><Link to={`/kemitraan/${k.id}`} className="btn-teks-gelap">Dokumen</Link></td>
                  </tr>
                ))}
              </tbody>
              {data && data.length > 0 && (
                <tfoot>
                  <tr><td colSpan={6}>{data.length} kemitraan</td><td className="angka">{rupiah(total)}</td><td /></tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
