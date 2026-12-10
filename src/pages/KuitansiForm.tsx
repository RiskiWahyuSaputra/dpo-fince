import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import KuitansiDok, { nomorKuitansi } from '../dokumen/KuitansiDok'
import { Field, InputUang, KartuSet, useAksi } from '../components/ui'
import { angsuranBerikut, jadwalAngsuran } from '../lib/angsuran'
import { api } from '../lib/api'
import { hariIni, kapital, rupiah, terbilang } from '../lib/format'
import type { Invoice, Kuitansi, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

type Form = Omit<Kuitansi, 'id' | 'nomor' | 'nomor_invoice' | 'nomor_urut'>

const formKosong = (): Form => ({
  tanggal: hariIni(), nama: '', jumlah: 0, untuk_pembayaran: '', catatan: '', invoice_id: null, ttd_digital: false,
})

export default function KuitansiForm() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const { data: lama } = useData<Kuitansi>(id ? `/kuitansi/${id}` : null)
  const { data: daftarInvoice } = useData<Invoice[]>('/invoice')
  const [f, setF] = useState<Form>(formKosong)
  const [urutOtomatis, setUrutOtomatis] = useState(0)
  const aksi = useAksi()

  useEffect(() => {
    if (lama) setF({ ...lama })
  }, [lama])
  useEffect(() => {
    if (id) return
    api.get<{ urut: number }>(`/nomor-berikut/kuitansi?tanggal=${f.tanggal}`).then((r) => setUrutOtomatis(r.urut), () => {})
  }, [id, f.tanggal])

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  // Isi otomatis dari invoice: nama, keperluan (deskripsi), dan sisa tagihan
  const pilihInvoice = async (invId: number | null) => {
    ubah('invoice_id', invId)
    if (!invId) return
    const inv = await api.get<Invoice>(`/invoice/${invId}`)
    const deskripsi = inv.item.map((it) => it.deskripsi).join('; ')
    // Kasbon: isi dengan sisa angsuran berikutnya, bukan seluruh sisa tagihan
    const jadwal = inv.angsuran_kali && inv.angsuran_mulai ? jadwalAngsuran(Number(inv.total), inv.angsuran_kali, inv.angsuran_mulai, Number(inv.dibayar)) : []
    const berikut = angsuranBerikut(jadwal)
    setF((x) => ({
      ...x,
      invoice_id: invId,
      nama: inv.nama,
      untuk_pembayaran: berikut ? `Angsuran ke-${berikut.ke} dari ${jadwal.length}: ${deskripsi}` : deskripsi,
      jumlah: berikut ? berikut.jumlah - berikut.terbayar : Math.max(0, inv.total - inv.dibayar) || inv.total,
    }))
  }
  const dariUrl = sp.get('invoice')
  useEffect(() => {
    if (!id && dariUrl) pilihInvoice(Number(dariUrl))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, dariUrl])

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const body = f
    let tujuan = id
    const ok = await aksi.jalankan(async () => {
      if (id) await api.put(`/kuitansi/${id}`, body)
      else tujuan = String((await api.post<{ id: number }>('/kuitansi', body)).id)
    })
    if (ok) nav(`/kuitansi/${tujuan}`)
  }

  const urut = id ? lama?.nomor_urut ?? 0 : urutOtomatis

  const nomor = nomorKuitansi(urut, f.tanggal)

  return (
    <section>
      <header className="page-head">
        <h1>{id ? 'Ubah kuitansi' : 'Buat kuitansi'}</h1>
        <p>{id ? `Mengubah ${lama?.nomor ?? ''}.` : 'Pilih invoice agar nama, keperluan, dan sisa tagihan terisi otomatis.'}</p>
      </header>
      <div className="surat-grid">
        <form className="form-kartu" onSubmit={simpan}>
          <KartuSet judul="Nomor & tanggal" ket="Nomor dibuat otomatis mengikuti data yang sudah ada.">
            <div className="isian-grid">
              <Field label="Nomor" bantuan={id ? 'Nomor urut tetap; bulan dan tahun mengikuti tanggal.' : 'Otomatis: nomor terakhir + 1.'}>
                <output className="nomor-otomatis">{nomor || '…'}</output>
              </Field>
              <Field label="Tanggal kuitansi"><input type="date" value={f.tanggal} onChange={(e) => ubah('tanggal', e.target.value)} required /></Field>
            </div>
          </KartuSet>

          <KartuSet judul="Dari invoice" ket="Opsional. Status bayar invoice ikut diperbarui.">
            <Field label="Invoice">
              <select value={f.invoice_id ?? ''} onChange={(e) => pilihInvoice(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Tidak terkait invoice</option>
                {daftarInvoice?.map((inv) => (
                  <option key={inv.id} value={inv.id}>{inv.nomor} · {inv.nama}{inv.angsuran_kali ? ' · kasbon' : ''} · sisa {rupiah(Math.max(0, inv.total - inv.dibayar))}</option>
                ))}
              </select>
            </Field>
          </KartuSet>

          <KartuSet judul="Pembayaran diterima">
            <div className="isian-grid">
              <Field label="Telah diterima dari" lebar><input value={f.nama} onChange={(e) => ubah('nama', e.target.value)} required /></Field>
              <Field label="Jumlah (Rp)" lebar bantuan={f.jumlah > 0 && kapital(terbilang(f.jumlah))}>
                <InputUang value={f.jumlah} onChange={(n) => ubah('jumlah', n)} required />
              </Field>
              <Field label="Untuk pembayaran" lebar>
                <textarea rows={2} value={f.untuk_pembayaran} onChange={(e) => ubah('untuk_pembayaran', e.target.value)} required
                  placeholder="Pelunasan Akuisisi 10% Cabang Bandung" />
              </Field>
              <Field label="Catatan" lebar><input value={f.catatan} onChange={(e) => ubah('catatan', e.target.value)} placeholder="Opsional" /></Field>
            </div>
          </KartuSet>

          <KartuSet judul="Tanda tangan">
            <label className="centang">
              <input type="checkbox" checked={f.ttd_digital} onChange={(e) => ubah('ttd_digital', e.target.checked)} />
              <span>Tampilkan tanda tangan dan stempel digital<small>Biarkan mati bila kuitansi ditandatangani basah di atas meterai.</small></span>
            </label>
          </KartuSet>

          <div className="bilah-simpan ada-perubahan">
            <span className="status-simpan">
              {aksi.error ? <span className="pesan-error">{aksi.error}</span> : <>Jumlah <strong className="nominal-perunggu">{rupiah(f.jumlah)}</strong></>}
            </span>
            <button type="button" className="btn-kedua" onClick={() => nav(-1)}>Batal</button>
            <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : id ? 'Simpan perubahan' : 'Simpan kuitansi'}</button>
          </div>
        </form>
        <div className="preview-wrap">
          <div className="pratinjau-kepala"><strong>Pratinjau</strong><span className="catatan">Berubah saat Anda mengetik</span></div>
          {set && <KuitansiDok set={set} d={{ ...f, nomor }} />}
        </div>
      </div>
    </section>
  )
}
