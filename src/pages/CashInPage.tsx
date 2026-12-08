import { useState, type FormEvent } from 'react'
import { Field, InputUang, Kosong, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { bulanIni, hariIni, rupiah, tanggalIndo } from '../lib/format'
import type { Cabang, CashIn, Kemitraan } from '../lib/types'
import { useData } from '../lib/useData'

type Form = { id: number; tanggal: string; nama: string; cabang_id: string; kemitraan_id: string; nominal: number; keterangan: string }
const kosong = (): Form => ({ id: 0, tanggal: hariIni(), nama: '', cabang_id: '', kemitraan_id: '', nominal: 0, keterangan: '' })

export default function CashInPage() {
  const [bulan, setBulan] = useState(bulanIni())
  const { data, error, muat } = useData<CashIn[]>(bulan ? `/cash-in?bulan=${bulan}` : '/cash-in')
  const { data: cabang } = useData<Cabang[]>('/cabang')
  const { data: kemitraan } = useData<Kemitraan[]>('/kemitraan')
  const [f, setF] = useState<Form>(kosong)
  const aksi = useAksi()

  // Memilih kemitraan mengisi nama dan cabang otomatis
  const pilihKemitraan = (id: string) => {
    const k = kemitraan?.find((x) => String(x.id) === id)
    setF({ ...f, kemitraan_id: id, nama: k?.nama ?? f.nama, cabang_id: k?.cabang_id ? String(k.cabang_id) : f.cabang_id })
  }

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const body = { ...f, cabang_id: f.cabang_id || null, kemitraan_id: f.kemitraan_id || null }
    const ok = await aksi.jalankan(() => (f.id ? api.put(`/cash-in/${f.id}`, body) : api.post('/cash-in', body)))
    if (ok) {
      setF(kosong())
      muat()
    }
  }
  const hapus = async (c: CashIn) => {
    if (!confirm(`Hapus cash in ${c.nama} ${rupiah(c.nominal)}?`)) return
    if (await aksi.jalankan(() => api.del(`/cash-in/${c.id}`))) muat()
  }
  const ubah = (c: CashIn) =>
    setF({ id: c.id, tanggal: c.tanggal, nama: c.nama, cabang_id: c.cabang_id ? String(c.cabang_id) : '',
      kemitraan_id: c.kemitraan_id ? String(c.kemitraan_id) : '', nominal: c.nominal, keterangan: c.keterangan })

  const total = data?.reduce((s, c) => s + c.nominal, 0) ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Cash In</h1>
        <p>Pembayaran masuk dari mitra.</p>
      </header>

      <form className="panel form-grid" onSubmit={simpan}>
        <Field label="Tanggal"><input type="date" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} required /></Field>
        <Field label="Kemitraan (opsional)">
          <select value={f.kemitraan_id} onChange={(e) => pilihKemitraan(e.target.value)}>
            <option value="">Tidak dikaitkan</option>
            {kemitraan?.map((k) => <option key={k.id} value={k.id}>{k.nama} · {k.no_fppk}</option>)}
          </select>
        </Field>
        <Field label="Nama"><input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} required /></Field>
        <Field label="Cabang (kode DRM)">
          <select value={f.cabang_id} onChange={(e) => setF({ ...f, cabang_id: e.target.value })}>
            <option value="">–</option>
            {cabang?.map((c) => <option key={c.id} value={c.id}>{c.kode_drm} · {c.nama}</option>)}
          </select>
        </Field>
        <Field label="Nominal (Rp)"><InputUang value={f.nominal} onChange={(n) => setF({ ...f, nominal: n })} required /></Field>
        <Field label="Keterangan"><input value={f.keterangan} onChange={(e) => setF({ ...f, keterangan: e.target.value })} placeholder="mis. DP, pelunasan" /></Field>
        <div className="form-aksi">
          <button className="btn-utama" disabled={aksi.kirim}>{f.id ? 'Simpan perubahan' : 'Tambah cash in'}</button>
          {f.id > 0 && <button type="button" className="btn-kedua" onClick={() => setF(kosong())}>Batal</button>}
          <Pesan error={aksi.error} />
        </div>
      </form>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <div className="ringkas">Total <strong>{rupiah(total)}</strong></div>
        </div>
        <Pesan error={error} />
        {data?.length === 0 ? <Kosong>Belum ada cash in{bulan ? ' di bulan ini' : ''}.</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel">
              <thead><tr><th>Tanggal</th><th>Nama</th><th>Kode DRM</th><th>Keterangan</th><th className="angka">Nominal</th><th aria-label="Aksi" /></tr></thead>
              <tbody>
                {data?.map((c) => (
                  <tr key={c.id}>
                    <td>{tanggalIndo(c.tanggal)}</td>
                    <td>{c.nama}{c.no_fppk && <div className="sub mono">{c.no_fppk}</div>}</td>
                    <td className="mono">{c.kode_drm}</td>
                    <td>{c.keterangan}</td>
                    <td className="angka">{rupiah(c.nominal)}</td>
                    <td className="aksi">
                      <button className="btn-teks-gelap" onClick={() => ubah(c)}>Ubah</button>
                      <button className="btn-teks-bahaya" onClick={() => hapus(c)}>Hapus</button>
                    </td>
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
