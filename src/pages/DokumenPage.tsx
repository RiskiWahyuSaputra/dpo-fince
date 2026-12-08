import { Link, useParams } from 'react-router-dom'
import { Pesan } from '../components/ui'
import Dokumen from '../dokumen/Dokumen'
import { buatVariabel, type Pengaturan } from '../dokumen/variabel'
import type { Kemitraan } from '../lib/types'
import { useData } from '../lib/useData'

export type Template = { jenis: string; judul: string; isi: string }

export const JENIS_DOKUMEN: [string, string][] = [['FPPK', 'FPPK'], ['MOU', 'MOU'], ['PEMBERITAHUAN', 'Surat Pemberitahuan']]
const GABUNG = 'GABUNG' // FPPK + surat pemberitahuan dalam satu file, seperti dokumen aslinya

/** Status gambar kop & tanda tangan yang sudah diunggah */
export function useGambar() {
  const { data } = useData<{ kunci: string }[]>('/berkas')
  return { kop: Boolean(data?.some((b) => b.kunci === 'kop')), ttd: Boolean(data?.some((b) => b.kunci === 'ttd')) }
}

export default function DokumenPage() {
  const { id, jenis = 'FPPK' } = useParams()
  const { data: k, error } = useData<Kemitraan>(`/kemitraan/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const { data: semua, error: errTpl } = useData<Template[]>('/template')
  const gambar = useGambar()

  const daftar = jenis === GABUNG ? ['FPPK', 'PEMBERITAHUAN'] : [jenis]
  const tpl = daftar.map((j) => semua?.find((t) => t.jenis === j)).filter((t): t is Template => Boolean(t))
  const siap = Boolean(k && set && semua)

  const cetak = () => {
    // Nama file PDF: "266-DR-BDV-FPPK-XII-2026 Yonatan Surabaya"
    const lama = document.title
    if (k) {
      const nomor = jenis === 'MOU' ? k.no_mou : jenis === 'PEMBERITAHUAN' ? k.no_pemberitahuan || k.no_fppk : k.no_fppk
      document.title = [nomor.replaceAll('/', '-'), k.nama.trim(), k.cabang ?? ''].join(' ').trim()
    }
    window.print()
    document.title = lama
  }

  return (
    <section>
      <header className="page-head">
        <h1>{jenis === GABUNG ? 'FPPK + Surat Pemberitahuan' : tpl[0]?.judul ?? 'Dokumen'}</h1>
        <p>{k ? <Link to={`/kemitraan/${k.id}`} className="tautan">{k.nama}</Link> : 'Memuat…'}</p>
        <button className="btn-utama" onClick={cetak} disabled={!siap}>Cetak / Simpan PDF</button>
      </header>

      <div className="jenis" role="tablist" aria-label="Jenis dokumen">
        {[[GABUNG, 'FPPK + Pemberitahuan'] as [string, string], ...JENIS_DOKUMEN].map(([j, label]) => (
          <Link key={j} to={`/kemitraan/${id}/dokumen/${j}`} role="tab" aria-selected={j === jenis}
            className={j === jenis ? 'chip aktif' : 'chip'}>
            {label}
          </Link>
        ))}
        <Link to={`/pengaturan?tab=template&jenis=${jenis === GABUNG ? 'FPPK' : jenis}`} className="chip chip-garis">Ubah template</Link>
      </div>

      <Pesan error={error || errTpl} />
      <p className="catatan layar-saja">Bagian bertanda kuning berarti datanya belum diisi di data kemitraan atau pengaturan.</p>
      {k && set && (
        <div className="preview-wrap tumpuk-kertas">
          {tpl.map((t) => (
            <Dokumen key={t.jenis} template={t.isi} variabel={buatVariabel(k, set)} set={set} kop={gambar.kop} ttd={gambar.ttd} jenis={t.jenis} />
          ))}
        </div>
      )}
    </section>
  )
}
