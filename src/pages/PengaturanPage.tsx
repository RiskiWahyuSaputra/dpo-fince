import { useEffect, useState, type FormEvent } from 'react'
import { Field, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import type { Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

type Isian = [kunci: string, label: string, opsi?: { panjang?: boolean; contoh?: string }]

const GRUP: [string, Isian[]][] = [
  ['Perusahaan (kolom "Dari" di invoice)', [
    ['perusahaan_nama', 'Nama perusahaan', { contoh: 'PT. Nama Perusahaan' }],
    ['perusahaan_alamat', 'Alamat', { panjang: true }],
    ['kota_surat', 'Kota tanda tangan', { contoh: 'Cimahi' }],
  ]],
  ['Rekening pembayaran', [
    ['rekening_bank', 'Bank', { contoh: 'Bank Syariah Indonesia (BSI)' }],
    ['rekening_nomor', 'Nomor rekening'],
    ['rekening_nama', 'Atas nama'],
    ['email_finance', 'Email bukti transfer'],
    ['wa_finance', 'WhatsApp bukti transfer'],
  ]],
  ['Penanda tangan', [
    ['penandatangan_nama', 'Nama (invoice)'],
    ['penandatangan_nama_kuitansi', 'Nama di kuitansi (kosong = sama)'],
    ['penandatangan_jabatan', 'Jabatan', { contoh: 'SPV Finance' }],
  ]],
  ['Penomoran', [
    ['kode_nomor', 'Kode nomor', { contoh: 'DR-FAT' }],
    ['nomor_awal_invoice', 'Nomor awal invoice (jika belum ada data)'],
    ['nomor_awal_kuitansi', 'Nomor awal kuitansi (jika belum ada data)'],
    ['kode_formulir_invoice', 'Kode formulir di pojok invoice', { contoh: 'F-CRC/FAT/001' }],
  ]],
]

export default function PengaturanPage() {
  const { data } = useData<Pengaturan>('/pengaturan')
  const [form, setForm] = useState<Pengaturan>({})
  const [sukses, setSukses] = useState('')
  const aksi = useAksi()
  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    setSukses('')
    if (await aksi.jalankan(() => api.put('/pengaturan', form))) setSukses('Pengaturan tersimpan.')
  }

  return (
    <section>
      <header className="page-head">
        <h1>Pengaturan</h1>
        <p>Data yang tercetak di invoice dan kuitansi, serta gambar kop, tanda tangan, dan stempel.</p>
      </header>
      <form className="form-pengaturan" onSubmit={simpan}>
        {GRUP.map(([judul, isian]) => (
          <fieldset key={judul} className="panel form-grid">
            <legend>{judul}</legend>
            {isian.map(([k, label, o]) => (
              <Field key={k} label={label} lebar={o?.panjang}>
                {o?.panjang
                  ? <textarea rows={3} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                  : <input value={form[k] ?? ''} placeholder={o?.contoh} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}
              </Field>
            ))}
          </fieldset>
        ))}
        <div className="form-aksi">
          <button className="btn-utama" disabled={aksi.kirim}>Simpan pengaturan</button>
          <Pesan error={aksi.error} sukses={sukses} />
        </div>
      </form>
      <div className="panel gambar-grid ruang-atas-panel">
        <UnggahGambar kunci="kop" label="Kop surat" ket="Satu gambar A4 penuh berisi header dan footer, dipasang di belakang isi." />
        <UnggahGambar kunci="ttd" label="Tanda tangan" ket="PNG latar transparan." />
        <UnggahGambar kunci="stempel" label="Stempel" ket="PNG latar transparan." />
      </div>
    </section>
  )
}

function UnggahGambar({ kunci, label, ket }: { kunci: string; label: string; ket: string }) {
  const [versi, setVersi] = useState(() => Date.now())
  const [ada, setAda] = useState(true)
  const aksi = useAksi()

  const unggah = async (file: File | undefined) => {
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    if (await aksi.jalankan(() => api.put(`/berkas/${kunci}`, fd))) {
      setAda(true)
      setVersi(Date.now())
    }
  }
  const hapus = async () => {
    if (!confirm('Hapus gambar ini?')) return
    if (await aksi.jalankan(() => api.del(`/berkas/${kunci}`))) setAda(false)
  }

  return (
    <div className="gambar-unggah">
      <strong>{label}</strong>
      <span className="catatan">{ket}</span>
      <div className={`gambar-pratinjau gambar-${kunci}`}>
        {ada ? <img src={`/api/berkas/${kunci}?v=${versi}`} alt={label} onError={() => setAda(false)} /> : <span className="catatan">Belum ada gambar</span>}
      </div>
      <div className="form-aksi">
        <label className="btn-kedua">
          {ada ? 'Ganti gambar' : 'Unggah gambar'}
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => unggah(e.target.files?.[0])} />
        </label>
        {ada && <button type="button" className="btn-teks-bahaya" onClick={hapus}>Hapus</button>}
        <Pesan error={aksi.error} />
      </div>
    </div>
  )
}
