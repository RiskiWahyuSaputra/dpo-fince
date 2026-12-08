import { Link, useParams } from 'react-router-dom'
import { Pesan } from '../components/ui'
import Dokumen from '../dokumen/Dokumen'
import { buatVariabel, type Pengaturan } from '../dokumen/variabel'
import type { Kemitraan } from '../lib/types'
import { useData } from '../lib/useData'

export type Template = { jenis: string; judul: string; isi: string }

export const JENIS_DOKUMEN: [string, string][] = [['FPPK', 'FPPK'], ['MOU', 'MOU'], ['PEMBERITAHUAN', 'Surat Pemberitahuan']]

export default function DokumenPage() {
  const { id, jenis = 'FPPK' } = useParams()
  const { data: k, error } = useData<Kemitraan>(`/kemitraan/${id}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const { data: tpl, error: errTpl } = useData<Template>(`/template/${jenis}`)

  const cetak = () => {
    // nama file PDF mengikuti judul halaman
    const lama = document.title
    if (k && tpl) document.title = `${(jenis === 'MOU' ? k.no_mou : jenis === 'FPPK' ? k.no_fppk : k.no_pemberitahuan).replaceAll('/', '-')} ${k.nama}`
    window.print()
    document.title = lama
  }

  return (
    <section>
      <header className="page-head">
        <h1>{tpl?.judul ?? 'Dokumen'}</h1>
        <p>{k ? <Link to={`/kemitraan/${k.id}`} className="tautan">{k.nama}</Link> : 'Memuat…'}</p>
        <button className="btn-utama" onClick={cetak} disabled={!k || !tpl || !set}>Cetak / Simpan PDF</button>
      </header>

      <div className="jenis" role="tablist" aria-label="Jenis dokumen">
        {JENIS_DOKUMEN.map(([j, label]) => (
          <Link key={j} to={`/kemitraan/${id}/dokumen/${j}`} role="tab" aria-selected={j === jenis}
            className={j === jenis ? 'chip aktif' : 'chip'}>
            {label}
          </Link>
        ))}
        <Link to={`/template?jenis=${jenis}`} className="chip chip-garis">Ubah template</Link>
      </div>

      <Pesan error={error || errTpl} />
      <p className="catatan layar-saja">Bagian bertanda kuning berarti datanya belum diisi di data kemitraan.</p>
      {k && set && tpl && (
        <div className="preview-wrap">
          <Dokumen template={tpl.isi} variabel={buatVariabel(k, set)} set={set} />
        </div>
      )}
    </section>
  )
}
