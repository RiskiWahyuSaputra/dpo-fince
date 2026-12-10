import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pesan, useAksi } from '../components/ui'
import InvoiceDok, { nomorInvoice } from '../dokumen/InvoiceDok'
import KuitansiDok, { nomorKuitansi } from '../dokumen/KuitansiDok'
import { api } from '../lib/api'
import { hariIni } from '../lib/format'
import type { Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'

type Isian = { k: string; label: string; lebar?: boolean; panjang?: boolean; contoh?: string; bantuan?: string; angka?: boolean }
type Bagian = { judul: string; ket: string; isian: Isian[] }

const BAGIAN: Bagian[] = [
  {
    judul: 'Perusahaan',
    ket: 'Tercetak di kolom "Dari" pada invoice.',
    isian: [
      { k: 'perusahaan_nama', label: 'Nama perusahaan', contoh: 'PT. Nama Perusahaan' },
      { k: 'kota_surat', label: 'Kota tanda tangan', contoh: 'Cimahi', bantuan: 'Mis. "Cimahi, 8 Desember 2026"' },
      { k: 'perusahaan_alamat', label: 'Alamat', lebar: true, panjang: true, bantuan: 'Tekan Enter untuk pindah baris, sama seperti di invoice.' },
    ],
  },
  {
    judul: 'Rekening & konfirmasi pembayaran',
    ket: 'Tujuan transfer dan kontak pengiriman bukti transfer di invoice.',
    isian: [
      { k: 'rekening_bank', label: 'Bank', lebar: true, contoh: 'Bank Syariah Indonesia (BSI)' },
      { k: 'rekening_nomor', label: 'Nomor rekening', angka: true },
      { k: 'rekening_nama', label: 'Atas nama' },
      { k: 'email_finance', label: 'Email bukti transfer', contoh: 'finance@perusahaan.com' },
      { k: 'wa_finance', label: 'WhatsApp bukti transfer', contoh: '08xx-xxxx-xxxx' },
    ],
  },
  {
    judul: 'Penanda tangan',
    ket: 'Nama di bawah tanda tangan invoice dan kuitansi.',
    isian: [
      { k: 'penandatangan_nama', label: 'Nama di invoice' },
      { k: 'penandatangan_nama_kuitansi', label: 'Nama di kuitansi', bantuan: 'Kosongkan bila sama dengan invoice.' },
      { k: 'penandatangan_jabatan', label: 'Jabatan', contoh: 'SPV Finance' },
    ],
  },
  {
    judul: 'Kode formulir',
    ket: 'Nomor dokumen dibuat otomatis: 001/F/INV/XII/2026 dan 001/F/KUI/XII/2026.',
    isian: [
      { k: 'kode_formulir_invoice', label: 'Kode formulir invoice', contoh: 'F-CRC/FAT/001', bantuan: 'Di pojok kanan bawah invoice.' },
    ],
  },
  {
    judul: 'Ruang kop surat',
    ket: 'Jarak isi dokumen dari tepi kertas (mm) agar tidak menimpa header dan footer kop. Sesuaikan bila kop diganti.',
    isian: [
      { k: 'kop_ruang_atas', label: 'Atas (mm)', angka: true, contoh: '55', bantuan: 'Di bawah header kop.' },
      { k: 'kop_ruang_bawah', label: 'Bawah (mm)', angka: true, contoh: '38', bantuan: 'Di atas footer kop.' },
      { k: 'kop_ruang_samping', label: 'Kiri & kanan (mm)', angka: true, contoh: '25' },
    ],
  },
]

// Data contoh untuk pratinjau; tidak disimpan
const contohInvoice = {
  tanggal: hariIni(), jatuh_tempo: hariIni(), sapaan: 'Bapak', nama: 'Nama Calon Mitra',
  alamat: 'Jalan Contoh No. 1, RT/RW 001/002, Desa Contoh, Kecamatan Contoh, Kota Contoh, Provinsi Contoh',
  ttd_digital: true,
  item: [{ deskripsi: 'Pembayaran Akuisisi 30% Cabang Contoh', jumlah: 150_000_000, keterangan: '' }],
}
const contohKuitansi = {
  tanggal: hariIni(), nama: 'Nama Calon Mitra', jumlah: 59_500_000,
  untuk_pembayaran: 'Pelunasan Akuisisi 10% Cabang Contoh', catatan: '', ttd_digital: true,
}

export default function PengaturanPage() {
  const { data, setData } = useData<Pengaturan>('/pengaturan')
  const [form, setForm] = useState<Pengaturan>({})
  const [sukses, setSukses] = useState('')
  const [contoh, setContoh] = useState<'invoice' | 'kuitansi'>('invoice')
  const [versiGambar, setVersiGambar] = useState(0)
  const aksi = useAksi()
  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    setSukses('')
    if (await aksi.jalankan(async () => {
      await api.put('/pengaturan', form)
      setData(form)
    })) setSukses('Template surat tersimpan')
  }

  const berubah = Boolean(data) && BAGIAN.some((b) => b.isian.some((i) => (form[i.k] ?? '') !== (data?.[i.k] ?? '')))
  const gambarBerubah = () => setVersiGambar((v) => v + 1)

  return (
    <section>
      <header className="page-head">
        <h1>Template Surat</h1>
        <p>Kop surat, tanda tangan, stempel, dan data perusahaan yang tercetak di invoice dan kuitansi. Contoh dokumen ikut berubah saat Anda mengetik.</p>
      </header>
      <div className="surat-grid pengaturan-grid">
        <div className="pengaturan-kolom">
          <form className="form-pengaturan" onSubmit={simpan}>
            {BAGIAN.map((b) => (
              <section key={b.judul} className="kartu-set">
                <header>
                  <h2>{b.judul}</h2>
                  <p>{b.ket}</p>
                </header>
                <div className="isian-grid">
                  {b.isian.map((i) => (
                    <label key={i.k} className={i.lebar ? 'field field-lebar' : 'field'}>
                      <span>{i.label}</span>
                      {i.panjang
                        ? <textarea rows={3} value={form[i.k] ?? ''} onChange={(e) => setForm({ ...form, [i.k]: e.target.value })} />
                        : <input value={form[i.k] ?? ''} placeholder={i.contoh} inputMode={i.angka ? 'numeric' : undefined}
                            onChange={(e) => setForm({ ...form, [i.k]: e.target.value })} />}
                      {i.bantuan && <small className="bantuan">{i.bantuan}</small>}
                    </label>
                  ))}
                </div>
              </section>
            ))}
            <div className={berubah ? 'bilah-simpan ada-perubahan' : 'bilah-simpan'}>
              <span className="status-simpan" role="status">
                {aksi.error ? <span className="pesan-error">{aksi.error}</span>
                  : berubah ? 'Ada perubahan yang belum disimpan'
                  : sukses || 'Semua perubahan tersimpan'}
              </span>
              {berubah && <button type="button" className="btn-kedua" onClick={() => data && setForm(data)}>Batalkan</button>}
              <button className="btn-utama" disabled={aksi.kirim || !berubah}>{aksi.kirim ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>

          <section className="kartu-set">
            <header>
              <h2>Gambar dokumen</h2>
              <p>Tersimpan langsung saat diunggah. PNG dengan latar transparan untuk tanda tangan dan stempel.</p>
            </header>
            <div className="gambar-grid">
              <UnggahGambar onUbah={gambarBerubah} kunci="kop" label="Kop surat" ket="A4 penuh, header + footer" />
              <UnggahGambar onUbah={gambarBerubah} kunci="ttd" label="Tanda tangan" ket="PNG transparan" />
              <UnggahGambar onUbah={gambarBerubah} kunci="stempel" label="Stempel" ket="PNG transparan" />
            </div>
          </section>
        </div>

        <div className="preview-wrap">
          <div className="pratinjau-kepala">
            <div className="jenis" role="tablist" aria-label="Contoh dokumen">
              <button type="button" role="tab" aria-selected={contoh === 'invoice'} className={contoh === 'invoice' ? 'chip aktif' : 'chip'} onClick={() => setContoh('invoice')}>Invoice</button>
              <button type="button" role="tab" aria-selected={contoh === 'kuitansi'} className={contoh === 'kuitansi' ? 'chip aktif' : 'chip'} onClick={() => setContoh('kuitansi')}>Kuitansi</button>
            </div>
            <span className="catatan">Nama dan nominal hanya contoh</span>
          </div>
          {contoh === 'invoice'
            ? <InvoiceDok key={versiGambar} set={form} d={{ ...contohInvoice, nomor: nomorInvoice(1, contohInvoice.tanggal) }} />
            : <KuitansiDok key={versiGambar} set={form} d={{ ...contohKuitansi, nomor: nomorKuitansi(1, contohKuitansi.tanggal) }} />}
        </div>
      </div>
    </section>
  )
}

function UnggahGambar({ kunci, label, ket, onUbah }: { kunci: string; label: string; ket: string; onUbah: () => void }) {
  const [versi, setVersi] = useState(() => Date.now())
  const [ada, setAda] = useState(true)
  const pilih = useRef<HTMLInputElement>(null)
  const aksi = useAksi()

  const unggah = async (file: File | undefined) => {
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    if (await aksi.jalankan(() => api.put(`/berkas/${kunci}`, fd))) {
      setAda(true)
      setVersi(Date.now())
      onUbah()
    }
    if (pilih.current) pilih.current.value = ''
  }
  const hapus = async () => {
    if (!confirm(`Hapus gambar ${label.toLowerCase()}?`)) return
    if (await aksi.jalankan(() => api.del(`/berkas/${kunci}`))) {
      setAda(false)
      onUbah()
    }
  }

  return (
    <div className="gambar-unggah">
      <button type="button" className={`gambar-pratinjau gambar-${kunci}`} onClick={() => pilih.current?.click()}
        aria-label={`${ada ? 'Ganti' : 'Unggah'} gambar ${label.toLowerCase()}`}>
        {ada
          ? <img src={`/api/berkas/${kunci}?v=${versi}`} alt="" onError={() => setAda(false)} />
          : <span className="gambar-kosong">Belum ada<br />Klik untuk unggah</span>}
      </button>
      <div className="gambar-info">
        <strong>{label}</strong>
        <small>{ket}</small>
      </div>
      <div className="gambar-aksi">
        <button type="button" className="btn-teks-gelap" onClick={() => pilih.current?.click()} disabled={aksi.kirim}>
          {aksi.kirim ? 'Mengunggah…' : ada ? 'Ganti' : 'Unggah'}
        </button>
        {ada && <button type="button" className="btn-teks-bahaya" onClick={hapus}>Hapus</button>}
      </div>
      <input ref={pilih} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => unggah(e.target.files?.[0])} />
      <Pesan error={aksi.error} />
    </div>
  )
}
