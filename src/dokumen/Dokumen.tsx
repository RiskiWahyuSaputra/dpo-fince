import { Fragment, type ReactNode } from 'react'
import type { Pengaturan } from './variabel'

/** Ganti {{nama}} dengan nilainya. Variabel yang kosong/tidak dikenal ditandai agar mudah dicek. */
function isi(teks: string, v: Record<string, string>): ReactNode[] {
  return teks.split(/(\{\{\s*\w+\s*\}\})/g).map((bagian, i) => {
    const m = /^\{\{\s*(\w+)\s*\}\}$/.exec(bagian)
    if (!m) return <Fragment key={i}>{bagian}</Fragment>
    const nilai = v[m[1]]
    if (nilai === undefined) return <mark key={i} className="var-salah" title="Variabel tidak dikenal">{bagian}</mark>
    if (!nilai) return <mark key={i} className="var-kosong" title={`${m[1]} belum diisi`}>{'.'.repeat(12)}</mark>
    return <Fragment key={i}>{nilai}</Fragment>
  })
}

type Blok =
  | { t: 'judul' | 'sub' | 'p'; teks: string }
  | { t: 'tabel'; baris: [string, string][] }
  | { t: 'ttd' | 'ttd-dua' | 'halaman' }

/** Ubah teks template menjadi blok-blok dokumen */
export function urai(sumber: string): Blok[] {
  const blok: Blok[] = []
  let paragraf: string[] = []
  const tutupParagraf = () => {
    if (paragraf.length) blok.push({ t: 'p', teks: paragraf.join('\n') })
    paragraf = []
  }
  for (const mentah of sumber.replace(/\r/g, '').split('\n')) {
    const baris = mentah.trimEnd()
    const t = baris.trim()
    if (!t) { tutupParagraf(); continue }
    if (t === '---') { tutupParagraf(); blok.push({ t: 'halaman' }); continue }
    if (t === '[ttd]' || t === '[ttd-dua]') { tutupParagraf(); blok.push({ t: t.slice(1, -1) as 'ttd' | 'ttd-dua' }); continue }
    if (t.startsWith('## ')) { tutupParagraf(); blok.push({ t: 'sub', teks: t.slice(3) }); continue }
    if (t.startsWith('# ')) { tutupParagraf(); blok.push({ t: 'judul', teks: t.slice(2) }); continue }
    const pipa = t.indexOf(' | ')
    if (pipa > 0) {
      tutupParagraf()
      const akhir = blok[blok.length - 1]
      const row: [string, string] = [t.slice(0, pipa).trim(), t.slice(pipa + 3).trim()]
      if (akhir?.t === 'tabel') akhir.baris.push(row)
      else blok.push({ t: 'tabel', baris: [row] })
      continue
    }
    paragraf.push(t)
  }
  tutupParagraf()
  return blok
}

export default function Dokumen({ template, variabel, set }: { template: string; variabel: Record<string, string>; set: Pengaturan }) {
  const blok = urai(template)
  return (
    <article className="kertas" aria-label="Pratinjau dokumen">
      <header className="kop">
        <div className="kop-nama">{set.perusahaan_nama}</div>
        <div>{set.perusahaan_alamat}</div>
        <div>{set.perusahaan_kontak}</div>
      </header>
      <div className="surat-isi">
        {blok.map((b, i) => {
          switch (b.t) {
            case 'judul': return <h2 key={i} className="dok-judul">{isi(b.teks, variabel)}</h2>
            case 'sub': return <h3 key={i} className="dok-sub">{isi(b.teks, variabel)}</h3>
            case 'p': return <p key={i} className="dok-p">{isi(b.teks, variabel)}</p>
            case 'tabel':
              return (
                <table key={i} className="surat-tabel">
                  <tbody>
                    {b.baris.map(([k, v], j) => (
                      <tr key={j}><td>{isi(k, variabel)}</td><td>:</td><td>{isi(v, variabel)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )
            case 'halaman': return <div key={i} className="ganti-halaman" aria-hidden />
            case 'ttd':
              return (
                <div key={i} className="surat-ttd">
                  <div>{variabel.perusahaan}</div>
                  <div>{variabel.jabatan_penandatangan}</div>
                  <div className="ttd-ruang" />
                  <div className="ttd-nama">{variabel.penandatangan}</div>
                </div>
              )
            case 'ttd-dua':
              return (
                <div key={i} className="ttd-dua">
                  <div>
                    <div>PIHAK PERTAMA</div>
                    <div>{variabel.perusahaan}</div>
                    <div className="ttd-ruang" />
                    <div className="ttd-nama">{variabel.penandatangan}</div>
                    <div>{variabel.jabatan_penandatangan}</div>
                  </div>
                  <div>
                    <div>PIHAK KEDUA</div>
                    <div>Mitra</div>
                    <div className="ttd-ruang" />
                    <div className="ttd-nama">{variabel.nama_mitra}</div>
                  </div>
                </div>
              )
          }
        })}
      </div>
    </article>
  )
}
