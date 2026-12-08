import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import InvoiceDok, { nomorInvoice } from '../dokumen/InvoiceDok'
import { Field, InputUang, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { hariIni, rupiah } from '../lib/format'
import type { Invoice, InvoiceItem, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

type Form = Omit<Invoice, 'id' | 'nomor' | 'total' | 'dibayar' | 'kuitansi' | 'nomor_urut'> & { nomor_urut: number | '' }

const itemKosong: InvoiceItem = { deskripsi: '', jumlah: 0, keterangan: '' }
const formKosong = (): Form => ({
  nomor_urut: '', tanggal: hariIni(), jatuh_tempo: null, sapaan: 'Bapak', nama: '', alamat: '', lokasi: '',
  ttd_digital: true, item: [{ ...itemKosong }],
})

export default function InvoiceForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const { data: lama } = useData<Invoice>(id ? `/invoice/${id}` : null)
  const [f, setF] = useState<Form>(formKosong)
  const [urutOtomatis, setUrutOtomatis] = useState(0)
  const aksi = useAksi()

  useEffect(() => {
    if (lama) setF({ ...lama, nomor_urut: lama.nomor_urut, item: lama.item.length ? lama.item : [{ ...itemKosong }] })
  }, [lama])
  useEffect(() => {
    if (id) return
    api.get<{ urut: number }>(`/nomor-berikut/invoice?tanggal=${f.tanggal}`).then((r) => setUrutOtomatis(r.urut), () => {})
  }, [id, f.tanggal])

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const ubahItem = (i: number, p: Partial<InvoiceItem>) => setF((x) => ({ ...x, item: x.item.map((it, j) => (j === i ? { ...it, ...p } : it)) }))
  const total = f.item.reduce((s, it) => s + it.jumlah, 0)
  const urut = Number(f.nomor_urut) || urutOtomatis

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const body = { ...f, nomor_urut: f.nomor_urut || null, jatuh_tempo: f.jatuh_tempo || null }
    let tujuan = id
    const ok = await aksi.jalankan(async () => {
      if (id) await api.put(`/invoice/${id}`, body)
      else tujuan = String((await api.post<{ id: number }>('/invoice', body)).id)
    })
    if (ok) nav(`/invoice/${tujuan}`)
  }

  return (
    <section>
      <header className="page-head">
        <h1>{id ? 'Ubah invoice' : 'Buat invoice'}</h1>
        <p>Pratinjau di kanan berubah langsung saat Anda mengetik.</p>
      </header>
      <div className="surat-grid">
        <form className="form" onSubmit={simpan}>
          <fieldset>
            <legend>Nomor & tanggal</legend>
            <div className="row">
              <Field label="Nomor urut">
                <input type="number" min={1} value={f.nomor_urut} placeholder={urutOtomatis ? `${urutOtomatis} (otomatis)` : 'otomatis'}
                  onChange={(e) => ubah('nomor_urut', e.target.value ? Number(e.target.value) : '')} />
              </Field>
              <Field label="Tanggal"><input type="date" value={f.tanggal} onChange={(e) => ubah('tanggal', e.target.value)} required /></Field>
            </div>
            <Field label="Bayar sebelum (opsional)"><input type="date" value={f.jatuh_tempo ?? ''} onChange={(e) => ubah('jatuh_tempo', e.target.value || null)} /></Field>
          </fieldset>
          <fieldset>
            <legend>Kepada</legend>
            <div className="row">
              <Field label="Sapaan">
                <select value={f.sapaan} onChange={(e) => ubah('sapaan', e.target.value)}>
                  <option>Bapak</option><option>Ibu</option><option value="">(tanpa sapaan)</option>
                </select>
              </Field>
              <Field label="Lokasi / cabang"><input value={f.lokasi} onChange={(e) => ubah('lokasi', e.target.value)} placeholder="Cirebon" /></Field>
            </div>
            <Field label="Nama lengkap dan gelar"><input value={f.nama} onChange={(e) => ubah('nama', e.target.value)} required /></Field>
            <Field label="Alamat"><textarea rows={3} value={f.alamat} onChange={(e) => ubah('alamat', e.target.value)} /></Field>
            <p className="catatan">Lokasi dipakai untuk nama file PDF, tidak dicetak di invoice.</p>
          </fieldset>
          <fieldset>
            <legend>Rincian tagihan</legend>
            {f.item.map((it, i) => (
              <div key={i} className="item-invoice">
                <Field label={`Deskripsi ${f.item.length > 1 ? i + 1 : ''}`}>
                  <textarea rows={2} value={it.deskripsi} onChange={(e) => ubahItem(i, { deskripsi: e.target.value })} required
                    placeholder="Pembayaran Akuisisi 30% Dental Rakyat Point Cabang Cirebon" />
                </Field>
                <div className="row">
                  <Field label="Jumlah (Rp)"><InputUang value={it.jumlah} onChange={(n) => ubahItem(i, { jumlah: n })} /></Field>
                  <Field label="Keterangan"><input value={it.keterangan} onChange={(e) => ubahItem(i, { keterangan: e.target.value })} /></Field>
                </div>
                {f.item.length > 1 && (
                  <button type="button" className="btn-teks-bahaya" onClick={() => ubah('item', f.item.filter((_, j) => j !== i))}>Hapus baris {i + 1}</button>
                )}
              </div>
            ))}
            <div className="form-aksi">
              <button type="button" className="btn-kedua" onClick={() => ubah('item', [...f.item, { ...itemKosong }])}>Tambah baris</button>
              <span className="ringkas">Total <strong>{rupiah(total)}</strong></span>
            </div>
          </fieldset>
          <label className="centang">
            <input type="checkbox" checked={f.ttd_digital} onChange={(e) => ubah('ttd_digital', e.target.checked)} />
            Tampilkan tanda tangan dan stempel digital
          </label>
          <div className="form-aksi">
            <button className="btn-utama" disabled={aksi.kirim}>{id ? 'Simpan perubahan' : 'Simpan invoice'}</button>
            <button type="button" className="btn-kedua" onClick={() => nav(-1)}>Batal</button>
            <Pesan error={aksi.error} />
          </div>
        </form>
        <div className="preview-wrap">
          {set && <InvoiceDok set={set} d={{ ...f, nomor: nomorInvoice(urut, f.tanggal, set) }} />}
        </div>
      </div>
    </section>
  )
}
