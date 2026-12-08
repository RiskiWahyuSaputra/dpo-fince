import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Kosong } from '../components/ui'
import { rupiah, tanggalIndo } from '../lib/format'
import type { Invoice } from '../lib/types'
import { useData } from '../lib/useData'

export function statusBayar(total: number, dibayar: number) {
  if (dibayar <= 0) return <span className="label-abu">Belum dibayar</span>
  if (dibayar < total) return <span className="label-kuning">Dibayar sebagian</span>
  return <span className="label-hijau">Lunas</span>
}

export default function InvoicePage() {
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error } = useData<Invoice[]>(`/invoice?${q}`)
  const total = data?.reduce((s, x) => s + Number(x.total), 0) ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Invoice</h1>
        <p>Tagihan ke mitra. Nomor dibuat otomatis, mis. 036/DR-FAT/INV/X/2026.</p>
        <Link to="/invoice/baru" className="btn-utama">Buat invoice</Link>
      </header>
      <div className="panel">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / nomor / lokasi"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <div className="ringkas">{data?.length ?? 0} invoice · <strong>{rupiah(total)}</strong></div>
        </div>
        {error && <p className="pesan-error">{error}</p>}
        {data?.length === 0 ? <Kosong>Belum ada invoice{bulan || cari ? ' yang cocok dengan filter' : ''}.</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel">
              <thead><tr><th>Nomor</th><th>Tanggal</th><th>Kepada</th><th className="angka">Total</th><th className="angka">Dibayar</th><th>Status</th></tr></thead>
              <tbody>
                {data?.map((x) => (
                  <tr key={x.id}>
                    <td className="mono"><Link className="tautan" to={`/invoice/${x.id}`}>{x.nomor}</Link></td>
                    <td className="nowrap">{tanggalIndo(x.tanggal)}</td>
                    <td>{x.sapaan} {x.nama}{x.lokasi && <div className="sub">{x.lokasi}</div>}</td>
                    <td className="angka">{rupiah(x.total)}</td>
                    <td className="angka">{rupiah(x.dibayar)}</td>
                    <td>{statusBayar(Number(x.total), Number(x.dibayar))}</td>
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
