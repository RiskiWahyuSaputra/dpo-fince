import { Fragment, type ReactNode } from 'react'
import type { Pengaturan } from './variabel'

type V = Record<string, string>

/** Teks satu baris: {{variabel}}, **tebal**, *miring* */
function isi(teks: string, v: V): ReactNode[] {
  return teks.split(/(\*\*.+?\*\*|\*[^*\s][^*]*?\*|\{\{\s*\w+\s*\}\})/g).map((bagian, i) => {
    if (/^\*\*.+\*\*$/.test(bagian)) return <strong key={i}>{isi(bagian.slice(2, -2), v)}</strong>
    if (/^\*[^*].*\*$/.test(bagian)) return <em key={i}>{isi(bagian.slice(1, -1), v)}</em>
    const m = /^\{\{\s*(\w+)\s*\}\}$/.exec(bagian)
    if (!m) return <Fragment key={i}>{bagian}</Fragment>
    const nilai = v[m[1]]
    if (nilai === undefined) return <mark key={i} className="var-salah" title="Variabel tidak dikenal">{bagian}</mark>
    if (!nilai) return <mark key={i} className="var-kosong" title={`${m[1]} belum diisi`}>{'.'.repeat(12)}</mark>
    return <Fragment key={i}>{nilai}</Fragment>
  })
}

type ItemDaftar = { teks: string; anak: string[] }
type Ttd = { gambar: number; kiri: boolean; baris: string[] }

type Blok =
  | { t: 'judul' | 'sub' | 'p'; teks: string }
  | { t: 'tabel' | 'kotak'; baris: string[][] }
  | { t: 'daftar'; item: ItemDaftar[] }
  | { t: 'tanda-tangan'; ttd: Ttd }
  | { t: 'ttd' | 'ttd-dua' | 'halaman' | 'kosong' }

const kolom = (s: string) => s.split(/\s\|\s?|\s?\|\s/).map((x) => x.trim())

/** Ubah teks template menjadi blok-blok dokumen */
export function urai(sumber: string): Blok[] {
  const blok: Blok[] = []
  let paragraf: string[] = []
  let ttd: Ttd | null = null
  const tutup = () => {
    if (paragraf.length) blok.push({ t: 'p', teks: paragraf.join('\n') })
    paragraf = []
  }
  const akhir = () => blok[blok.length - 1]
  let kosongBeruntun = 0

  for (const mentah of sumber.replace(/\r/g, '').split('\n')) {
    const t = mentah.trim()

    // Blok tanda tangan: [tanda-tangan gambar=2 kiri] ... [/tanda-tangan]
    if (ttd) {
      if (t === '[/tanda-tangan]') { blok.push({ t: 'tanda-tangan', ttd }); ttd = null } else if (t) ttd.baris.push(t)
      continue
    }
    const buka = /^\[tanda-tangan([^\]]*)\]$/.exec(t)
    if (buka) {
      tutup()
      ttd = { gambar: Number(/gambar=(\d+)/.exec(buka[1])?.[1] ?? 0), kiri: /\bkiri\b/.test(buka[1]), baris: [] }
      continue
    }

    // Baris menjorok setelah butir daftar = lanjutan butir tersebut
    const a = akhir()
    if (t && /^\s{2,}|^\t/.test(mentah) && a?.t === 'daftar' && !paragraf.length) {
      a.item[a.item.length - 1].anak.push(t)
      continue
    }

    // Baris kosong pertama memisahkan paragraf; baris kosong berikutnya menjadi baris kosong di dokumen
    if (!t) {
      tutup()
      if (++kosongBeruntun > 1) blok.push({ t: 'kosong' })
      continue
    }
    kosongBeruntun = 0
    if (t === '---') { tutup(); blok.push({ t: 'halaman' }); continue }
    if (t === '[ttd]' || t === '[ttd-dua]') { tutup(); blok.push({ t: t.slice(1, -1) as 'ttd' | 'ttd-dua' }); continue }
    if (t.startsWith('## ')) { tutup(); blok.push({ t: 'sub', teks: t.slice(3) }); continue }
    if (t.startsWith('# ')) { tutup(); blok.push({ t: 'judul', teks: t.slice(2) }); continue }

    const butir = /^\d+[.)]\s+(.*)$/.exec(t)
    if (butir) {
      tutup()
      const b = akhir()
      if (b?.t === 'daftar') b.item.push({ teks: butir[1], anak: [] })
      else blok.push({ t: 'daftar', item: [{ teks: butir[1], anak: [] }] })
      continue
    }

    const jenisTabel = t.startsWith('|| ') ? 'kotak' : t.includes(' | ') ? 'tabel' : null
    if (jenisTabel) {
      tutup()
      const row = kolom(jenisTabel === 'kotak' ? t.slice(3) : t)
      const b = akhir()
      if (b?.t === jenisTabel) b.baris.push(row)
      else blok.push({ t: jenisTabel, baris: [row] })
      continue
    }
    paragraf.push(t)
  }
  tutup()
  if (ttd) blok.push({ t: 'tanda-tangan', ttd })
  return blok
}

/** "Label | nilai" -> label : nilai. Label yang sudah diakhiri titik dua tidak diberi kolom titik dua lagi. */
function TabelTitikDua({ baris, v }: { baris: string[][]; v: V }) {
  return (
    <table className="surat-tabel">
      <tbody>
        {baris.map(([k, ...nilai], j) => (
          <tr key={j}>
            <td>{isi(k, v)}</td>
            {!k.endsWith(':') && <td className="titik-dua">:</td>}
            <td>{isi(nilai.join(' | '), v)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function TandaTangan({ ttd, v, gambarTtd }: { ttd: Ttd; v: V; gambarTtd: boolean }) {
  const iNama = ttd.baris.findIndex((b) => b.startsWith('@'))
  const kepala = (iNama < 0 ? [] : ttd.baris.slice(0, iNama)).map(kolom)
  const nama = iNama < 0 ? [] : kolom(ttd.baris[iNama].slice(1))
  const bawah = (iNama < 0 ? ttd.baris : ttd.baris.slice(iNama + 1)).map(kolom)
  const n = Math.max(1, nama.length, ...kepala.map((k) => k.length), ...bawah.map((k) => k.length))
  return (
    <div className={`blok-ttd ${ttd.kiri ? 'ttd-kiri' : ''}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
      {Array.from({ length: n }, (_, c) => (
        <div key={c} className="ttd-kolom">
          {kepala.map((k, i) => <div key={i}>{isi(k[c] ?? '', v)}</div>)}
          <div className="ttd-ruang">
            {gambarTtd && ttd.gambar === c + 1 && <img src="/api/berkas/ttd" alt="Tanda tangan" className="ttd-gambar" />}
          </div>
          {nama[c] !== undefined && <div className="ttd-nama">{isi(nama[c], v)}</div>}
          {bawah.map((k, i) => <div key={i}>{isi(k[c] ?? '', v)}</div>)}
        </div>
      ))}
    </div>
  )
}

type Props = { template: string; variabel: V; set: Pengaturan; kop?: boolean; ttd?: boolean; jenis?: string }

export default function Dokumen({ template, variabel, set, kop = false, ttd = false, jenis = '' }: Props) {
  const kelas = `kertas dok ${jenis ? `dok-${jenis}` : ''}`
  const blok = urai(template)
  const konten = (
      <div className="surat-isi">
        {blok.map((b, i) => {
          switch (b.t) {
            case 'judul': return <h2 key={i} className="dok-judul">{isi(b.teks, variabel)}</h2>
            case 'sub': return <h3 key={i} className="dok-sub">{isi(b.teks, variabel)}</h3>
            case 'p': return <p key={i} className="dok-p">{isi(b.teks, variabel)}</p>
            case 'tabel': return <TabelTitikDua key={i} baris={b.baris} v={variabel} />
            case 'kotak':
              return (
                <table key={i} className="dok-kotak">
                  <tbody>
                    {b.baris.map((r, j) => {
                      const Sel = j === 0 ? 'th' : 'td'
                      return <tr key={j}>{r.map((c, k) => <Sel key={k}>{isi(c, variabel)}</Sel>)}</tr>
                    })}
                  </tbody>
                </table>
              )
            case 'daftar':
              return (
                <ol key={i} className="dok-daftar">
                  {b.item.map((it, j) => (
                    <li key={j}>
                      {isi(it.teks, variabel)}
                      {it.anak.length > 0 && (it.anak.every((x) => x.includes(' | '))
                        ? <TabelTitikDua baris={it.anak.map(kolom)} v={variabel} />
                        : it.anak.map((x, k) => <div key={k}>{isi(x, variabel)}</div>))}
                    </li>
                  ))}
                </ol>
              )
            case 'tanda-tangan': return <TandaTangan key={i} ttd={b.ttd} v={variabel} gambarTtd={ttd} />
            case 'halaman': return <div key={i} className="ganti-halaman" aria-hidden />
            case 'kosong': return <div key={i} className="dok-kosong" aria-hidden />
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
  )

  if (!kop) {
    return (
      <article className={kelas} aria-label="Pratinjau dokumen">
        <header className="kop">
          <div className="kop-nama">{set.perusahaan_nama}</div>
          <div>{set.perusahaan_alamat}</div>
          <div>{set.perusahaan_kontak}</div>
        </header>
        {konten}
      </article>
    )
  }

  // Kop berupa gambar A4 penuh. thead/tfoot kosong berulang di tiap halaman cetak
  // sehingga isi tidak menimpa bagian atas dan bawah kop.
  return (
    <article className={`${kelas} dengan-kop`} aria-label="Pratinjau dokumen">
      <img src="/api/berkas/kop" alt="" className="kop-latar" />
      <table className="halaman-kop">
        <thead><tr><td className="ruang-atas" /></tr></thead>
        <tfoot><tr><td className="ruang-bawah" /></tr></tfoot>
        <tbody><tr><td className="isi-kop">{konten}</td></tr></tbody>
      </table>
    </article>
  )
}
