import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import InvoiceDok, { nomorInvoice } from '../dokumen/InvoiceDok'
import { Field, InputUang, KartuSet, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { hariIni, rupiah } from '../lib/format'
import type { Invoice, InvoiceItem, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

type Form = Omit<Invoice, 'id' | 'nomor' | 'total' | 'dibayar' | 'kuitansi' | 'nomor_urut'>

const itemKosong: InvoiceItem = { deskripsi: '', jumlah: 0, keterangan: '' }
const formKosong = (): Form => ({
  tanggal: hariIni(), jatuh_tempo: null, sapaan: 'Bapak', nama: '', alamat: '', lokasi: '',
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
    if (lama) setF({ ...lama, item: lama.item.length ? lama.item : [{ ...itemKosong }] })
  }, [lama])
  useEffect(() => {
    if (id) return
    api.get<{ urut: number }>(`/nomor-berikut/invoice?tanggal=${f.tanggal}`).then((r) => setUrutOtomatis(r.urut), () => {})
  }, [id, f.tanggal])

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const ubahItem = (i: number, p: Partial<InvoiceItem>) => setF((x) => ({ ...x, item: x.item.map((it, j) => (j === i ? { ...it, ...p } : it)) }))
  const total = f.item.reduce((s, it) => s + it.jumlah, 0)
  const urut = id ? lama?.nomor_urut ?? 0 : urutOtomatis

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const body = { ...f, jatuh_tempo: f.jatuh_tempo || null }
    let tujuan = id
    const ok = await aksi.jalankan(async () => {
      if (id) await api.put(`/invoice/${id}`, body)
      else tujuan = String((await api.post<{ id: number }>('/invoice', body)).id)
    })
    if (ok) nav(`/invoice/${tujuan}`)
  }

  const nomor = nomorInvoice(urut, f.tanggal)

  return (
    <section>
      <header className="page-head">
        <h1>{id ? 'Ubah invoice' : 'Buat invoice'}</h1>
        <p>{id ? `Mengubah ${lama?.nomor ?? ''}.` : 'Isi data tagihan; contoh dokumen di samping ikut berubah.'}</p>
      </header>
      <div className="surat-grid">
        <form className="form-kartu" onSubmit={simpan}>
          <KartuSet judul="Nomor & tanggal" ket="Nomor dibuat otomatis mengikuti data yang sudah ada.">
            <div className="isian-grid">
              <Field label="Nomor" bantuan={id ? 'Nomor urut tetap; bulan dan tahun mengikuti tanggal.' : 'Otomatis: nomor terakhir + 1.'}>
                <output className="nomor-otomatis">{nomor || '…'}</output>
              </Field>
              <Field label="Tanggal invoice"><input type="date" value={f.tanggal} onChange={(e) => ubah('tanggal', e.target.value)} required /></Field>
              <Field label="Bayar sebelum" bantuan="Opsional. Kosongkan bila tidak ada batas.">
                <input type="date" value={f.jatuh_tempo ?? ''} onChange={(e) => ubah('jatuh_tempo', e.target.value || null)} />
              </Field>
            </div>
          </KartuSet>

          <KartuSet judul="Kepada" ket='Tercetak di kolom "Kepada Yth" pada invoice.'>
            <div className="isian-grid">
              <Field label="Sapaan">
                <select value={f.sapaan} onChange={(e) => ubah('sapaan', e.target.value)}>
                  <option>Bapak</option><option>Ibu</option><option value="">Tanpa sapaan</option>
                </select>
              </Field>
              <Field label="Lokasi / cabang" bantuan="Untuk nama file PDF, tidak dicetak.">
                <input value={f.lokasi} onChange={(e) => ubah('lokasi', e.target.value)} placeholder="Cirebon" />
              </Field>
              <Field label="Nama lengkap dan gelar" lebar><input value={f.nama} onChange={(e) => ubah('nama', e.target.value)} required /></Field>
              <Field label="Alamat" lebar><textarea rows={3} value={f.alamat} onChange={(e) => ubah('alamat', e.target.value)} /></Field>
            </div>
          </KartuSet>

          <KartuSet judul="Rincian tagihan" ket="Setiap baris menjadi satu baris di tabel invoice."
            kanan={<span className="total-kartu">Total <strong>{rupiah(total)}</strong></span>}>
            <div className="daftar-item">
              {f.item.map((it, i) => (
                <div key={i} className="item-invoice">
                  <div className="item-kepala">
                    <span>Baris {i + 1}</span>
                    {f.item.length > 1 && (
                      <button type="button" className="btn-teks-bahaya" onClick={() => ubah('item', f.item.filter((_, j) => j !== i))}>Hapus</button>
                    )}
                  </div>
                  <div className="isian-grid">
                    <Field label="Deskripsi" lebar>
                      <textarea rows={2} value={it.deskripsi} onChange={(e) => ubahItem(i, { deskripsi: e.target.value })} required
                        placeholder="Pembayaran Akuisisi 30% Dental Rakyat Point Cabang Cirebon" />
                    </Field>
                    <Field label="Jumlah (Rp)"><InputUang value={it.jumlah} onChange={(n) => ubahItem(i, { jumlah: n })} /></Field>
                    <Field label="Keterangan"><input value={it.keterangan} onChange={(e) => ubahItem(i, { keterangan: e.target.value })} placeholder="Opsional" /></Field>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="btn-kedua btn-tambah" onClick={() => ubah('item', [...f.item, { ...itemKosong }])}>+ Tambah baris</button>
          </KartuSet>

          <KartuSet judul="Tanda tangan">
            <label className="centang">
              <input type="checkbox" checked={f.ttd_digital} onChange={(e) => ubah('ttd_digital', e.target.checked)} />
              <span>Tampilkan tanda tangan dan stempel digital<small>Gambar diambil dari Pengaturan.</small></span>
            </label>
          </KartuSet>

          <div className="bilah-simpan ada-perubahan">
            <span className="status-simpan">
              {aksi.error ? <span className="pesan-error">{aksi.error}</span> : <>Total <strong className="nominal-perunggu">{rupiah(total)}</strong></>}
            </span>
            <button type="button" className="btn-kedua" onClick={() => nav(-1)}>Batal</button>
            <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : id ? 'Simpan perubahan' : 'Simpan invoice'}</button>
          </div>
        </form>
        <div className="preview-wrap">
          <div className="pratinjau-kepala"><strong>Pratinjau</strong><span className="catatan">Berubah saat Anda mengetik</span></div>
          {set && <InvoiceDok set={set} d={{ ...f, nomor }} />}
        </div>
      </div>
    </section>
  )
}
