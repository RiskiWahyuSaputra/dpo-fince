import { useId, useRef, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useNotifikasi } from '../lib/notifikasi'
import { namaPerjalanan, type Perjalanan } from '../lib/pengeluaran'
import Ikon from './Ikon'

type Form = { asal: string; tujuan: string; tanggal_mulai: string; tanggal_selesai: string; catatan: string }

/**
 * Tombol + dialog tambah / ubah perjalanan vacation.
 * lepas: jumlah pengeluaran vacation yang belum masuk perjalanan; saat menambah bisa langsung dimasukkan.
 */
export default function DialogPerjalanan({ ubah, lepas = 0, onSimpan, kelasTombol = 'btn-utama' }: {
  ubah?: Perjalanan; lepas?: number; onSimpan: (id: number) => void; kelasTombol?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const idDialog = useId()
  const [f, setF] = useState<Form>({ asal: '', tujuan: '', tanggal_mulai: '', tanggal_selesai: '', catatan: '' })
  const [ambilLepas, setAmbilLepas] = useState(false)
  const [kirim, setKirim] = useState(false)
  const [error, setError] = useState('')
  const { beritahu } = useNotifikasi()

  const buka = () => {
    setF(ubah
      ? { asal: ubah.asal, tujuan: ubah.tujuan, tanggal_mulai: ubah.tanggal_mulai ?? '', tanggal_selesai: ubah.tanggal_selesai ?? '', catatan: ubah.catatan }
      : { asal: '', tujuan: '', tanggal_mulai: '', tanggal_selesai: '', catatan: '' })
    setAmbilLepas(!ubah && lepas > 0)
    setError('')
    ref.current?.showModal()
  }
  const isi = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    setKirim(true)
    setError('')
    try {
      let id = ubah?.id ?? 0
      if (ubah) await api.put(`/perjalanan/${ubah.id}`, f)
      else id = (await api.post<{ id: number; dipindah: number }>('/perjalanan', { ...f, ambil_lepas: ambilLepas })).id
      ref.current?.close()
      beritahu(ubah ? 'Perjalanan diperbarui' : 'Perjalanan ditambahkan', namaPerjalanan(f))
      onSimpan(id)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setKirim(false)
    }
  }

  return (
    <>
      <button type="button" className={kelasTombol} onClick={buka}>
        <Ikon nama={ubah ? 'ubah' : 'tambah'} />{ubah ? 'Ubah perjalanan' : 'Tambah perjalanan'}
      </button>
      <dialog ref={ref} className="dialog-konfirmasi dialog-perjalanan" aria-labelledby={`judul-pj-${idDialog}`}
        onClick={(e) => e.target === ref.current && !kirim && ref.current?.close()}>
        <form className="dialog-form" onSubmit={simpan}>
          <h2 id={`judul-pj-${idDialog}`}>{ubah ? 'Ubah perjalanan' : 'Tambah perjalanan'}</h2>
          <div className="isian-grid">
            <label className="field">
              <span>Dari</span>
              <input value={f.asal} onChange={(e) => isi('asal', e.target.value)} maxLength={100} placeholder="mis. Bandung" />
            </label>
            <label className="field">
              <span>Tujuan</span>
              <input value={f.tujuan} onChange={(e) => isi('tujuan', e.target.value)} maxLength={100} placeholder="mis. Bali" required />
            </label>
            <label className="field">
              <span>Berangkat</span>
              <input type="date" value={f.tanggal_mulai} onChange={(e) => isi('tanggal_mulai', e.target.value)} />
            </label>
            <label className="field">
              <span>Pulang</span>
              <input type="date" value={f.tanggal_selesai} min={f.tanggal_mulai || undefined} onChange={(e) => isi('tanggal_selesai', e.target.value)} />
            </label>
            <label className="field field-lebar">
              <span>Catatan</span>
              <input value={f.catatan} onChange={(e) => isi('catatan', e.target.value)} maxLength={255} placeholder="Opsional, mis. outing tim regional" />
            </label>
          </div>
          {!ubah && lepas > 0 && (
            <label className="centang">
              <input type="checkbox" checked={ambilLepas} onChange={(e) => setAmbilLepas(e.target.checked)} />
              <span>Masukkan {lepas} pengeluaran vacation yang belum punya perjalanan ke sini</span>
            </label>
          )}
          {error && <p className="pesan-error" role="alert">{error}</p>}
          <div className="dialog-aksi">
            <button type="button" className="btn-kedua" onClick={() => ref.current?.close()} disabled={kirim}>Batal</button>
            <button className="btn-utama" disabled={kirim}>{kirim ? 'Menyimpan…' : 'Simpan'}</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
