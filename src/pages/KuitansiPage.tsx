import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Kosong } from '../components/ui'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Kuitansi } from '../lib/types'
import { useData } from '../lib/useData'

export default function KuitansiPage() {
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error } = useData<Kuitansi[]>(`/kuitansi?${q}`)
  const total = data?.reduce((s, x) => s + Number(x.jumlah), 0) ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Kuitansi</h1>
        <p>Bukti penerimaan uang. Nomor dibuat otomatis, mis. 192/DR-FAT/CRC/X/2026.</p>
        <Link to="/kuitansi/baru" className="btn-utama">Buat kuitansi</Link>
      </header>
      <div className="panel">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / nomor / keperluan"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <div className="ringkas">{data?.length ?? 0} kuitansi · <strong>{rupiah(total)}</strong></div>
        </div>
        {error && <p className="pesan-error">{error}</p>}
        {data?.length === 0 ? <Kosong>Belum ada kuitansi{bulan || cari ? ' yang cocok dengan filter' : ''}.</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel">
              <thead><tr><th>Nomor</th><th>Tanggal</th><th>Diterima dari</th><th>Untuk pembayaran</th><th className="angka">Jumlah</th></tr></thead>
              <tbody>
                {data?.map((x) => (
                  <tr key={x.id}>
                    <td className="mono"><Link className="tautan" to={`/kuitansi/${x.id}`}>{x.nomor}</Link></td>
                    <td className="nowrap">{tanggalIndo(x.tanggal)}</td>
                    <td>{x.nama}</td>
                    <td>{x.untuk_pembayaran}{x.nomor_invoice && <div className="sub mono">{x.nomor_invoice}</div>}</td>
                    <td className="angka">{rupiah(x.jumlah)}</td>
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
