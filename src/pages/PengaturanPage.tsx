import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Field, InputUang, Kosong, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { rupiah } from '../lib/format'
import type { Cabang, Paket } from '../lib/types'
import { useData } from '../lib/useData'
import ImporPage from './ImporPage'
import TemplatePage from './TemplatePage'

const TAB: [string, string][] = [
  ['perusahaan', 'Perusahaan & Kop'],
  ['cabang', 'Cabang'],
  ['paket', 'Paket'],
  ['template', 'Template Dokumen'],
  ['impor', 'Impor Excel'],
]

export default function PengaturanPage() {
  const [sp, setSp] = useSearchParams()
  const tab = TAB.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'perusahaan'
  return (
    <section>
      <header className="page-head">
        <h1>Pengaturan</h1>
        <p>Data perusahaan, kode DRM cabang, harga paket, template dokumen, dan impor dari Excel.</p>
      </header>
      <div className="jenis" role="tablist">
        {TAB.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={k === tab} className={k === tab ? 'chip aktif' : 'chip'} onClick={() => setSp({ tab: k })}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'perusahaan' && <PengaturanTab />}
      {tab === 'cabang' && <CabangTab />}
      {tab === 'paket' && <PaketTab />}
      {tab === 'template' && <TemplatePage tertanam />}
      {tab === 'impor' && <ImporPage tertanam />}
    </section>
  )
}

function CabangTab() {
  const { data, muat } = useData<Cabang[]>('/cabang')
  const [form, setForm] = useState({ id: 0, kode_drm: '', nama: '' })
  const aksi = useAksi()

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await aksi.jalankan(() =>
      form.id ? api.put(`/cabang/${form.id}`, form) : api.post('/cabang', form))
    if (ok) {
      setForm({ id: 0, kode_drm: '', nama: '' })
      muat()
    }
  }
  const hapus = async (c: Cabang) => {
    if (!confirm(`Hapus cabang ${c.kode_drm} ${c.nama}?`)) return
    if (await aksi.jalankan(() => api.del(`/cabang/${c.id}`))) muat()
  }

  return (
    <div className="panel">
      <form className="form-baris" onSubmit={simpan}>
        <Field label="Kode DRM"><input value={form.kode_drm} onChange={(e) => setForm({ ...form, kode_drm: e.target.value })} placeholder="DRM0029" required /></Field>
        <Field label="Nama cabang"><input value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="Cirebon" required /></Field>
        <button className="btn-utama" disabled={aksi.kirim}>{form.id ? 'Simpan perubahan' : 'Tambah cabang'}</button>
        {form.id > 0 && <button type="button" className="btn-kedua" onClick={() => setForm({ id: 0, kode_drm: '', nama: '' })}>Batal</button>}
      </form>
      <Pesan error={aksi.error} />
      {data?.length === 0 ? <Kosong>Belum ada cabang. Tambahkan di atas, atau impor dari Excel.</Kosong> : (
        <table className="tabel">
          <thead><tr><th>Kode DRM</th><th>Nama cabang</th><th aria-label="Aksi" /></tr></thead>
          <tbody>
            {data?.map((c) => (
              <tr key={c.id}>
                <td className="mono">{c.kode_drm}</td>
                <td>{c.nama}</td>
                <td className="aksi">
                  <button className="btn-teks-gelap" onClick={() => setForm(c)}>Ubah</button>
                  <button className="btn-teks-bahaya" onClick={() => hapus(c)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

const paketKosong = { id: 0, kode: '', harga_penuh: 0, biaya_sewa_ruko: 0, biaya_renovasi: 0 }

function PaketTab() {
  const { data, muat } = useData<Paket[]>('/paket')
  const [form, setForm] = useState<Paket>(paketKosong)
  const aksi = useAksi()

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await aksi.jalankan(() => (form.id ? api.put(`/paket/${form.id}`, form) : api.post('/paket', form)))
    if (ok) {
      setForm(paketKosong)
      muat()
    }
  }
  const hapus = async (p: Paket) => {
    if (!confirm(`Hapus paket ${p.kode}?`)) return
    if (await aksi.jalankan(() => api.del(`/paket/${p.id}`))) muat()
  }

  return (
    <div className="panel">
      <form className="form-baris" onSubmit={simpan}>
        <Field label="Kode paket"><input value={form.kode} onChange={(e) => setForm({ ...form, kode: e.target.value })} placeholder="PRIO" required /></Field>
        <Field label="Harga 100% (Rp)"><InputUang value={form.harga_penuh} onChange={(n) => setForm({ ...form, harga_penuh: n })} /></Field>
        <Field label="Sewa ruko (Rp)"><InputUang value={form.biaya_sewa_ruko} onChange={(n) => setForm({ ...form, biaya_sewa_ruko: n })} /></Field>
        <Field label="Renovasi (Rp)"><InputUang value={form.biaya_renovasi} onChange={(n) => setForm({ ...form, biaya_renovasi: n })} /></Field>
        <button className="btn-utama" disabled={aksi.kirim}>{form.id ? 'Simpan' : 'Tambah'}</button>
        {form.id > 0 && <button type="button" className="btn-kedua" onClick={() => setForm(paketKosong)}>Batal</button>}
      </form>
      <Pesan error={aksi.error} />
      <p className="catatan">Nilai kepemilikan dihitung otomatis: persen × harga 100%. Contoh POINT 10% = {rupiah(59_500_000)}.</p>
      <table className="tabel">
        <thead><tr><th>Paket</th><th className="angka">Harga 100%</th><th className="angka">Sewa ruko</th><th className="angka">Renovasi</th><th aria-label="Aksi" /></tr></thead>
        <tbody>
          {data?.map((p) => (
            <tr key={p.id}>
              <td><strong>{p.kode}</strong></td>
              <td className="angka">{rupiah(p.harga_penuh)}</td>
              <td className="angka">{rupiah(p.biaya_sewa_ruko)}</td>
              <td className="angka">{rupiah(p.biaya_renovasi)}</td>
              <td className="aksi">
                <button className="btn-teks-gelap" onClick={() => setForm(p)}>Ubah</button>
                <button className="btn-teks-bahaya" onClick={() => hapus(p)}>Hapus</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const LABEL_PENGATURAN: [string, string][] = [
  ['perusahaan_nama', 'Nama perusahaan'],
  ['perusahaan_alamat', 'Alamat perusahaan'],
  ['perusahaan_kontak', 'Telepon / email'],
  ['penandatangan_nama', 'Nama penanda tangan'],
  ['penandatangan_jabatan', 'Jabatan penanda tangan'],
  ['kota_surat', 'Kota surat'],
  ['merek', 'Nama merek (mis. Dental Rakyat)'],
  ['rekening_bank', 'Bank rekening perusahaan'],
  ['rekening_nomor', 'Nomor rekening perusahaan'],
  ['rekening_nama', 'Atas nama rekening perusahaan'],
  ['kode_nomor', 'Kode nomor surat (mis. DR-BDV)'],
  ['nomor_awal', 'Nomor urut awal (jika belum ada data)'],
]

function PengaturanTab() {
  const { data } = useData<Record<string, string>>('/pengaturan')
  const [form, setForm] = useState<Record<string, string>>({})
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
    <form className="panel form-grid" onSubmit={simpan}>
      {LABEL_PENGATURAN.map(([k, label]) => (
        <Field key={k} label={label}>
          <input value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
        </Field>
      ))}
      <div className="form-aksi">
        <button className="btn-utama" disabled={aksi.kirim}>Simpan pengaturan</button>
        <Pesan error={aksi.error} sukses={sukses} />
      </div>
      <div className="field-lebar gambar-grid">
        <UnggahGambar kunci="kop" label="Kop surat (gambar A4 penuh, dipakai sebagai latar)" />
        <UnggahGambar kunci="ttd" label="Tanda tangan penanda tangan" />
      </div>
    </form>
  )
}

function UnggahGambar({ kunci, label }: { kunci: string; label: string }) {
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
      <span className="catatan">{label}</span>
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
