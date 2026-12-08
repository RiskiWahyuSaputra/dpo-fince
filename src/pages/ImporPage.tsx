import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Field, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { persen, rupiah } from '../lib/format'

type Hasil = {
  disimpan: boolean
  ringkas: { kemitraan_baru: number; kemitraan_ada: number; mitra_baru: number; cash_in_baru: number; cash_in_ada: number }
  catatan: { baris: number; pesan: string }[]
  kemitraan: { baris: number; no_fppk: string; nama: string; paket: string; kode_drm: string; persen: number; nilai: number; status: string }[]
  cash_in: { bulan: number | null; tahun: number; jumlah: number; total: number } | null
}

export default function ImporPage({ tertanam = false }: { tertanam?: boolean }) {
  const [file, setFile] = useState<File | null>(null)
  const [tahun, setTahun] = useState(String(new Date().getFullYear()))
  const [hasil, setHasil] = useState<Hasil | null>(null)
  const aksi = useAksi()

  const kirim = async (simpan: boolean) => {
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('simpan', simpan ? '1' : '0')
    fd.append('tahun', tahun)
    await aksi.jalankan(async () => setHasil(await api.post<Hasil>('/impor', fd)))
  }
  const periksa = (e: FormEvent) => {
    e.preventDefault()
    kirim(false)
  }

  const r = hasil?.ringkas
  const adaYangBaru = r && (r.kemitraan_baru > 0 || r.cash_in_baru > 0)

  return (
    <section>
      {!tertanam && (
        <header className="page-head">
          <h1>Impor Excel</h1>
          <p>Pindahkan data dari spreadsheet ADM BIZDEV ke database.</p>
        </header>
      )}

      <form className="panel" onSubmit={periksa}>
        <p className="catatan">
          Sheet <strong>DATA</strong> diimpor sebagai kemitraan (kolom dicari dari judulnya). Bagian <strong>REKAP CASH IN</strong> diimpor
          sebagai cash in pada tanggal 1 bulan tersebut. Data yang nomor FPPK-nya sudah ada akan dilewati, jadi aman diimpor ulang.
        </p>
        <div className="form-baris">
          <Field label="File Excel (.xlsx)">
            <input type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setHasil(null) }} required />
          </Field>
          <Field label="Tahun untuk rekap cash in">
            <input type="number" min="2000" max="2100" value={tahun} onChange={(e) => { setTahun(e.target.value); setHasil(null) }} />
          </Field>
          <button className="btn-utama" disabled={!file || aksi.kirim}>{aksi.kirim && !hasil ? 'Memeriksa…' : 'Periksa file'}</button>
        </div>
        <Pesan error={aksi.error} />
      </form>

      {hasil && r && (
        <div className="panel" style={{ marginTop: 16 }}>
          <h2 className="judul-panel">{hasil.disimpan ? 'Impor selesai' : 'Pratinjau impor (belum disimpan)'}</h2>
          <div className="kartu-grid">
            <div className="kartu"><span>Kemitraan baru</span><strong>{r.kemitraan_baru}</strong></div>
            <div className="kartu"><span>Sudah ada (dilewati)</span><strong>{r.kemitraan_ada}</strong></div>
            <div className="kartu"><span>Mitra baru</span><strong>{r.mitra_baru}</strong></div>
            <div className="kartu"><span>Cash in baru</span><strong>{r.cash_in_baru}</strong></div>
          </div>
          {hasil.cash_in && (
            <p className="catatan">
              Rekap cash in: {hasil.cash_in.jumlah} baris, total {rupiah(hasil.cash_in.total)}
              {hasil.cash_in.bulan ? `, bulan ${hasil.cash_in.bulan}/${hasil.cash_in.tahun}` : ''}
              {r.cash_in_ada > 0 && `, ${r.cash_in_ada} sudah pernah diimpor`}.
            </p>
          )}

          {hasil.catatan.length > 0 && (
            <div className="peringatan">
              <strong>Perlu dicek ({hasil.catatan.length})</strong>
              <ul>{hasil.catatan.map((c, i) => <li key={i}>{c.baris > 0 && `Baris ${c.baris}: `}{c.pesan}</li>)}</ul>
            </div>
          )}

          <div className="form-aksi">
            {!hasil.disimpan && (
              <button className="btn-utama" disabled={!adaYangBaru || aksi.kirim} onClick={() => kirim(true)}>
                {aksi.kirim ? 'Menyimpan…' : 'Simpan ke database'}
              </button>
            )}
            {hasil.disimpan && <Link to="/kemitraan" className="btn-utama">Lihat data kemitraan</Link>}
            {!adaYangBaru && !hasil.disimpan && <span className="catatan">Tidak ada data baru untuk diimpor.</span>}
          </div>

          <div className="tabel-wrap">
            <table className="tabel">
              <thead><tr><th>Baris</th><th>No FPPK</th><th>Nama</th><th>Paket</th><th>Kode DRM</th><th className="angka">Persen</th><th className="angka">Nilai</th><th>Status</th></tr></thead>
              <tbody>
                {hasil.kemitraan.map((k) => (
                  <tr key={k.baris}>
                    <td>{k.baris}</td><td className="mono">{k.no_fppk}</td><td>{k.nama}</td><td>{k.paket}</td>
                    <td className="mono">{k.kode_drm}</td><td className="angka">{persen(k.persen)}</td><td className="angka">{rupiah(k.nilai)}</td>
                    <td><span className={k.status === 'baru' ? 'label-paket' : 'label-abu'}>{k.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
