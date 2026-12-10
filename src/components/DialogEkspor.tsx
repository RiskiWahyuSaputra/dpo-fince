import { useId, useRef, useState, type FormEvent } from 'react'
import { unduh } from '../lib/api'
import { bulanIni, namaBulan } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import Ikon from './Ikon'

type Format = 'excel' | 'pdf'
type Jenis = 'bulan' | 'tahun'

/**
 * Tombol Ekspor + dialog pilih format dan periode (satu bulan, atau setahun dirinci per bulan).
 * menu: alamat API daftarnya, mis. '/invoice' -> /api/invoice/ekspor/excel?bulan=2026-12
 */
export default function DialogEkspor({ menu, judul, bulanAwal }: { menu: string; judul: string; bulanAwal: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const idDialog = useId()
  const [format, setFormat] = useState<Format>('excel')
  const [jenis, setJenis] = useState<Jenis>('bulan')
  const [bulan, setBulan] = useState(bulanIni)
  const [tahunIni] = useState(() => new Date().getFullYear())
  const [tahun, setTahun] = useState(tahunIni)
  const [kirim, setKirim] = useState(false)
  const [error, setError] = useState('')
  const { beritahu } = useNotifikasi()

  const tahunPilihan = Array.from({ length: 6 }, (_, i) => tahunIni - i)

  const buka = () => {
    // Bulan awal mengikuti filter di halaman bila ada
    if (bulanAwal) { setBulan(bulanAwal); setTahun(Number(bulanAwal.slice(0, 4))) }
    setError('')
    ref.current?.showModal()
  }

  const kirimEkspor = async (e: FormEvent) => {
    e.preventDefault()
    if (jenis === 'bulan' && !bulan) return setError('Pilih bulan dulu.')
    setKirim(true)
    setError('')
    try {
      const q = jenis === 'bulan' ? `bulan=${bulan}` : `tahun=${tahun}`
      const nama = await unduh(`${menu}/ekspor/${format}?${q}`)
      ref.current?.close()
      beritahu(format === 'excel' ? 'Excel diunduh' : 'PDF diunduh', nama)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setKirim(false)
    }
  }

  return (
    <>
      <button type="button" className="btn-kedua" onClick={buka}><Ikon nama="unduh" />Ekspor</button>
      <dialog ref={ref} className="dialog-konfirmasi dialog-ekspor" aria-labelledby={`judul-ekspor-${idDialog}`}
        onClick={(e) => e.target === ref.current && !kirim && ref.current?.close()}>
        <form className="dialog-form" onSubmit={kirimEkspor}>
          <h2 id={`judul-ekspor-${idDialog}`}>Ekspor {judul}</h2>

          <fieldset className="pilih-kartu">
            <legend>Format</legend>
            <label className={format === 'excel' ? 'aktif' : undefined}>
              <input type="radio" name={`format-${idDialog}`} checked={format === 'excel'} onChange={() => setFormat('excel')} />
              <Ikon nama="excel" /><span>Excel<small>.xlsx, bisa diolah</small></span>
            </label>
            <label className={format === 'pdf' ? 'aktif' : undefined}>
              <input type="radio" name={`format-${idDialog}`} checked={format === 'pdf'} onChange={() => setFormat('pdf')} />
              <Ikon nama="pdf" /><span>PDF<small>siap cetak / kirim</small></span>
            </label>
          </fieldset>

          <fieldset className="pilih-periode">
            <legend>Periode</legend>
            <label className="centang">
              <input type="radio" name={`jenis-${idDialog}`} checked={jenis === 'bulan'} onChange={() => setJenis('bulan')} />
              <span>Satu bulan</span>
            </label>
            {jenis === 'bulan' && (
              <label className="field sub-isian">
                <span className="sr-only">Bulan</span>
                <input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} required />
              </label>
            )}
            <label className="centang">
              <input type="radio" name={`jenis-${idDialog}`} checked={jenis === 'tahun'} onChange={() => setJenis('tahun')} />
              <span>Setahun, dirinci per bulan<small>{format === 'excel' ? 'Sheet rekap 12 bulan + satu sheet tiap bulan' : 'Tabel rekap 12 bulan + rincian tiap bulan'}</small></span>
            </label>
            {jenis === 'tahun' && (
              <label className="field sub-isian">
                <span className="sr-only">Tahun</span>
                <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))}>
                  {tahunPilihan.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
            )}
          </fieldset>

          {error && <p className="pesan-error" role="alert">{error}</p>}
          <div className="dialog-aksi">
            <button type="button" className="btn-kedua" onClick={() => ref.current?.close()} disabled={kirim}>Batal</button>
            <button className="btn-utama" disabled={kirim}>
              {kirim ? 'Menyiapkan…' : `Unduh ${jenis === 'bulan' ? (bulan ? namaBulan(bulan) : '') : tahun}`}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
