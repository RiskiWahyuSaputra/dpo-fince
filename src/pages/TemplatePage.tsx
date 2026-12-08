import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Field, Pesan, useAksi } from '../components/ui'
import Dokumen from '../dokumen/Dokumen'
import { buatVariabel, contohKemitraan, DAFTAR_VARIABEL, type Pengaturan } from '../dokumen/variabel'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { JENIS_DOKUMEN, useGambar, type Template } from './DokumenPage'

export default function TemplatePage({ tertanam = false }: { tertanam?: boolean }) {
  const [sp, setSp] = useSearchParams()
  const jenis = sp.get('jenis') ?? 'FPPK'
  const { data: tpl, setData } = useData<Template>(`/template/${jenis}`)
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [sukses, setSukses] = useState('')
  const aksi = useAksi()
  const gambar = useGambar()

  useEffect(() => {
    if (tpl) {
      setJudul(tpl.judul)
      setIsi(tpl.isi)
      setSukses('')
    }
  }, [tpl])

  const berubah = tpl && (tpl.isi !== isi || tpl.judul !== judul)

  const simpan = async () => {
    setSukses('')
    if (await aksi.jalankan(() => api.put(`/template/${jenis}`, { judul, isi }))) {
      setData({ jenis, judul, isi })
      setSukses('Template tersimpan.')
    }
  }
  const reset = async () => {
    if (!confirm('Kembalikan template ke draf awal? Perubahan Anda akan hilang.')) return
    let t: Template | undefined
    if (await aksi.jalankan(async () => { t = await api.post<Template>(`/template/${jenis}/reset`) })) setData(t!)
  }
  const sisip = (nama: string) => {
    const el = document.getElementById('isi-template') as HTMLTextAreaElement | null
    const teks = `{{${nama}}}`
    if (!el) return setIsi(isi + teks)
    const { selectionStart: a, selectionEnd: b } = el
    setIsi(isi.slice(0, a) + teks + isi.slice(b))
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + teks.length })
  }

  return (
    <section>
      {!tertanam && (
        <header className="page-head">
          <h1>Template Dokumen</h1>
          <p>Teks FPPK, MOU, dan surat pemberitahuan. Pratinjau memakai data contoh.</p>
        </header>
      )}

      <div className="jenis sub-tab" role="tablist" aria-label="Jenis dokumen">
        {JENIS_DOKUMEN.map(([j, label]) => (
          <button key={j} role="tab" aria-selected={j === jenis} className={j === jenis ? 'chip aktif' : 'chip'}
            onClick={() => (!berubah || confirm('Perubahan belum disimpan. Pindah template?')) && setSp((prev) => { prev.set('jenis', j); return prev })}>
            {label}
          </button>
        ))}
      </div>

      <div className="surat-grid template-grid">
        <div className="panel">
          <Field label="Judul"><input value={judul} onChange={(e) => setJudul(e.target.value)} /></Field>
          <Field label="Isi template">
            <textarea id="isi-template" className="editor" rows={26} value={isi} onChange={(e) => setIsi(e.target.value)} spellCheck={false} />
          </Field>
          <div className="form-aksi">
            <button className="btn-utama" onClick={simpan} disabled={aksi.kirim || !berubah}>Simpan template</button>
            <button className="btn-kedua" onClick={reset} disabled={aksi.kirim}>Kembalikan ke draf awal</button>
            <Pesan error={aksi.error} sukses={sukses} />
          </div>
          <details className="bantuan">
            <summary>Cara menulis template</summary>
            <ul>
              <li><code># Judul</code> judul tengah, <code>## Sub</code> subjudul tebal</li>
              <li><code>**tebal**</code>, <code>*miring*</code></li>
              <li><code>Label | nilai</code> baris tabel (label : nilai)</li>
              <li><code>|| Kolom 1 | Kolom 2</code> tabel dua kolom; baris pertama dicetak tebal sebagai judul</li>
              <li><code>1. teks</code> daftar bernomor. Baris yang menjorok (diawali spasi) di bawahnya ikut butir itu</li>
              <li>Satu baris kosong memisahkan paragraf; dua baris kosong = satu baris kosong di dokumen</li>
              <li><code>Label: | nilai</code> label yang diakhiri titik dua tidak diberi kolom titik dua lagi</li>
              <li><code>[tanda-tangan]</code> … <code>[/tanda-tangan]</code>: kolom dipisah <code>|</code>, baris berawalan <code>@</code> = nama penanda tangan,
                baris di atasnya judul, di bawahnya keterangan. <code>[tanda-tangan gambar=2]</code> memasang gambar tanda tangan di kolom 2,
                <code>kiri</code> rata kiri</li>
              <li><code>---</code> pindah ke halaman baru saat dicetak</li>
            </ul>
          </details>
          <div>
            <div className="catatan">Klik untuk menyisipkan variabel:</div>
            <div className="daftar-var">
              {DAFTAR_VARIABEL.map(([v, ket]) => (
                <button key={v} type="button" className="var-chip" title={ket} onClick={() => sisip(v)}>{v}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="preview-wrap">
          {set && <Dokumen template={isi} variabel={buatVariabel(contohKemitraan, set)} set={set} kop={gambar.kop} ttd={gambar.ttd} jenis={jenis} />}
        </div>
      </div>
    </section>
  )
}
