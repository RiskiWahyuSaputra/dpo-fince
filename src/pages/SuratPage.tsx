import { useEffect, useState } from 'react'
import { hariIni } from '../lib/format'
import { muat, simpan } from '../lib/storage'
import SuratForm from '../surat/SuratForm'
import SuratPreview from '../surat/SuratPreview'
import { templates } from '../surat/templates'
import type { DataSurat, TemplateSurat } from '../surat/types'

const KEY_KOP = 'dpo-fince:kop'
const KEY_TTD = 'dpo-fince:ttd'

function dataAwal(t: TemplateSurat): DataSurat {
  return {
    kop: muat(KEY_KOP, { nama: 'PT Dana Prima Optima', alamat: 'Jl. Merdeka No. 10, Jakarta', kontak: '(021) 555-0101 · finance@contoh.co.id' }),
    nomor: `001/${t.kode}/FIN/XII/2026`,
    tempat: 'Jakarta',
    tanggal: hariIni(),
    perihal: t.perihal,
    lampiran: '',
    penerima: { nama: '', jabatan: '', instansi: '', alamat: '' },
    ttd: muat(KEY_TTD, { nama: '', jabatan: 'Manajer Keuangan' }),
    isi: { ...t.contoh },
  }
}

export default function SuratPage() {
  const [template, setTemplate] = useState(templates[0])
  const [data, setData] = useState(() => dataAwal(templates[0]))

  // kop dan penanda tangan jarang berubah, jadi diingat di browser
  useEffect(() => simpan(KEY_KOP, data.kop), [data.kop])
  useEffect(() => simpan(KEY_TTD, data.ttd), [data.ttd])

  const gantiTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id)!
    setTemplate(t)
    // kop, penerima, dan penanda tangan dibawa; isi dan perihal mengikuti template baru
    setData((d) => ({ ...d, perihal: t.perihal, nomor: d.nomor.replace(`/${template.kode}/`, `/${t.kode}/`), isi: { ...t.contoh } }))
  }

  return (
    <section>
      <header className="page-head">
        <h1>Generate Surat</h1>
        <p>Pilih jenis surat, isi data, lalu cetak.</p>
        <button className="btn-utama" onClick={() => window.print()}>Cetak / Simpan PDF</button>
      </header>

      <div className="jenis" role="radiogroup" aria-label="Jenis surat">
        {templates.map((t) => (
          <button key={t.id} role="radio" aria-checked={t.id === template.id}
            className={t.id === template.id ? 'chip aktif' : 'chip'} onClick={() => gantiTemplate(t.id)}>
            {t.nama}
          </button>
        ))}
      </div>

      <div className="surat-grid">
        <SuratForm data={data} template={template} onChange={setData} />
        <div className="preview-wrap">
          <SuratPreview data={data} template={template} />
        </div>
      </div>
    </section>
  )
}
