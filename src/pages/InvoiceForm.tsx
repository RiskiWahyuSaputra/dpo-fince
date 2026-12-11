import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import InvoiceDok, { nomorInvoice } from '../dokumen/InvoiceDok'
import { Field, InputUang, KartuSet, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { tambahBulan, jadwalAngsuran } from '../lib/angsuran'
import { hariIni, rupiah, tanggalIndo } from '../lib/format'
import type { Invoice, InvoiceItem, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

type Form = Omit<Invoice, 'id' | 'nomor' | 'total' | 'dibayar' | 'kuitansi' | 'nomor_urut'>

const itemKosong: InvoiceItem = { deskripsi: '', jumlah: 0, keterangan: '' }
const formKosong = (): Form => ({
  tanggal: hariIni(), jatuh_tempo: null, sapaan: 'Bapak', nama: '', alamat: '', lokasi: '', telepon: '',
  ttd_digital: true, item: [{ ...itemKosong }], angsuran_kali: null, angsuran_mulai: null,
})

const PILIHAN_KALI = [3, 6, 10, 12]

export default function InvoiceForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const { data: lama } = useData<Invoice>(id ? `/invoice/${id}` : null)
  // Duplikat: /invoice/baru?dari=ID menyalin isi invoice lain dengan tanggal hari ini
  const [sp] = useSearchParams()
  const dari = !id ? sp.get('dari') : null
  const { data: sumber } = useData<Invoice>(dari ? `/invoice/${dari}` : null)
  const [f, setF] = useState<Form>(formKosong)
  const [urutOtomatis, setUrutOtomatis] = useState(0)
  const aksi = useAksi()

  useEffect(() => {
    if (!sumber) return
    const tgl = hariIni()
    // "Bayar sebelum" digeser dengan selisih hari yang sama dari tanggal invoice
    const selisih = sumber.jatuh_tempo ? Math.round((Date.parse(sumber.jatuh_tempo) - Date.parse(sumber.tanggal)) / 86_400_000) : null
    setF({
      tanggal: tgl,
      jatuh_tempo: selisih === null ? null : new Date(Date.parse(tgl) + selisih * 86_400_000).toISOString().slice(0, 10),
      sapaan: sumber.sapaan, nama: sumber.nama, alamat: sumber.alamat, lokasi: sumber.lokasi, telepon: sumber.telepon ?? '',
      ttd_digital: sumber.ttd_digital,
      item: sumber.item.length ? sumber.item.map((it) => ({ ...it })) : [{ ...itemKosong }],
      angsuran_kali: sumber.angsuran_kali,
      angsuran_mulai: sumber.angsuran_kali ? tambahBulan(tgl, 1) : null,
    })
  }, [sumber])
  useEffect(() => {
    if (lama) setF({ ...lama, telepon: lama.telepon ?? '', item: lama.item.length ? lama.item : [{ ...itemKosong }] })
  }, [lama])
  useEffect(() => {
    if (id) return
    api.get<{ urut: number }>(`/nomor-berikut/invoice?tanggal=${f.tanggal}`).then((r) => setUrutOtomatis(r.urut), () => {})
  }, [id, f.tanggal])

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const ubahItem = (i: number, p: Partial<InvoiceItem>) => setF((x) => ({ ...x, item: x.item.map((it, j) => (j === i ? { ...it, ...p } : it)) }))
  const total = f.item.reduce((s, it) => s + it.jumlah, 0)
  const urut = id ? lama?.nomor_urut ?? 0 : urutOtomatis

  const diangsur = f.angsuran_mulai !== null // tetap terbuka walau jumlah angsuran sedang dikosongkan
  const jadwal = diangsur ? jadwalAngsuran(total, f.angsuran_kali ?? 0, f.angsuran_mulai ?? '') : []
  const aturAngsuran = (aktif: boolean) => setF((x) => ({
    ...x,
    angsuran_kali: aktif ? x.angsuran_kali || 6 : null,
    angsuran_mulai: aktif ? x.angsuran_mulai || tambahBulan(x.tanggal, 1) : null,
  }))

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
        <h1>{id ? 'Ubah invoice' : dari ? 'Duplikat invoice' : 'Buat invoice'}</h1>
        <p>{id ? `Mengubah ${lama?.nomor ?? ''}.`
          : dari ? `Salinan dari ${sumber?.nomor ?? '…'} dengan nomor baru dan tanggal hari ini. Periksa isinya sebelum disimpan.`
          : 'Isi data tagihan; contoh dokumen di samping ikut berubah.'}</p>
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
              <Field label="Nomor WhatsApp" bantuan="Opsional, tidak dicetak. Untuk tombol kirim dan ingatkan lewat WA.">
                <input type="tel" inputMode="tel" value={f.telepon} onChange={(e) => ubah('telepon', e.target.value)} placeholder="0812-3456-7890" />
              </Field>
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
                        placeholder="Pembayaran Akuisisi 30% Cabang Bandung" />
                    </Field>
                    <Field label="Jumlah (Rp)"><InputUang value={it.jumlah} onChange={(n) => ubahItem(i, { jumlah: n })} /></Field>
                    <Field label="Keterangan"><input value={it.keterangan} onChange={(e) => ubahItem(i, { keterangan: e.target.value })} placeholder="Opsional" /></Field>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="btn-kedua btn-tambah" onClick={() => ubah('item', [...f.item, { ...itemKosong }])}>+ Tambah baris</button>
          </KartuSet>

          <KartuSet judul="Cara pembayaran" ket="Untuk kasbon, tagihan bisa dibayar dengan angsuran bulanan.">
            <label className="centang">
              <input type="checkbox" checked={diangsur} onChange={(e) => aturAngsuran(e.target.checked)} />
              <span>Kasbon, dibayar dengan angsuran<small>Pembayaran lewat kuitansi otomatis dihitung ke angsuran ke-1, ke-2, dan seterusnya.</small></span>
            </label>
            {diangsur && (
              <>
                <div className="isian-grid">
                  <Field label="Jumlah angsuran" bantuan="Berapa kali bayar, 2 sampai 60 kali.">
                    <input type="number" min={2} max={60} inputMode="numeric" value={f.angsuran_kali ?? ''} required
                      onChange={(e) => ubah('angsuran_kali', e.target.value ? Number(e.target.value) : 0)} />
                  </Field>
                  <Field label="Angsuran pertama" bantuan="Angsuran berikutnya tiap bulan di tanggal yang sama.">
                    <input type="date" value={f.angsuran_mulai ?? ''} onChange={(e) => ubah('angsuran_mulai', e.target.value)} required />
                  </Field>
                </div>
                <div className="pilihan-cepat" role="group" aria-label="Pilihan cepat jumlah angsuran">
                  {PILIHAN_KALI.map((n) => (
                    <button key={n} type="button" className={f.angsuran_kali === n ? 'chip aktif' : 'chip'} onClick={() => ubah('angsuran_kali', n)}>{n}×</button>
                  ))}
                </div>
                {jadwal.length > 0 ? (
                  <div className="ringkas-angsuran">
                    <strong>{jadwal.length}× {rupiah(jadwal[0].jumlah)}</strong>
                    <span>{tanggalIndo(jadwal[0].jatuh_tempo)} s.d. {tanggalIndo(jadwal[jadwal.length - 1].jatuh_tempo)}</span>
                    {jadwal[jadwal.length - 1].jumlah !== jadwal[0].jumlah && <small>Angsuran terakhir {rupiah(jadwal[jadwal.length - 1].jumlah)} (sisa pembulatan).</small>}
                  </div>
                ) : <p className="catatan">Isi rincian tagihan dulu untuk melihat besar angsuran.</p>}
              </>
            )}
          </KartuSet>

          <KartuSet judul="Tanda tangan">
            <label className="centang">
              <input type="checkbox" checked={f.ttd_digital} onChange={(e) => ubah('ttd_digital', e.target.checked)} />
              <span>Tampilkan tanda tangan dan stempel digital<small>Gambar diambil dari menu Template Surat.</small></span>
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
