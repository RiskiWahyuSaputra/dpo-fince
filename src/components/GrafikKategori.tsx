import { useState } from 'react'
import { rupiah } from '../lib/format'
import { warnaKategori } from '../lib/pengeluaran'

type Baris = { kategori: string; jumlah: number; total: number }

const MAKS_IRISAN = 6 // sisanya digabung "Lainnya" agar warna tetap mudah dibedakan

/** Donat pengeluaran per kategori + daftar persentase di sampingnya */
export default function GrafikKategori({ data }: { data: Baris[] }) {
  const [aktif, setAktif] = useState<string | null>(null)
  const urut = [...data].sort((a, b) => b.total - a.total)
  const irisan = urut.length > MAKS_IRISAN
    ? [...urut.slice(0, MAKS_IRISAN - 1), urut.slice(MAKS_IRISAN - 1).reduce((s, x) => ({ kategori: 'Kategori lain', jumlah: s.jumlah + x.jumlah, total: s.total + x.total }), { kategori: 'Kategori lain', jumlah: 0, total: 0 })]
    : urut
  const total = irisan.reduce((s, x) => s + x.total, 0)
  if (!total) return <p className="grafik-kosong-statis">Belum ada pengeluaran di tahun ini.</p>

  const r = 70, keliling = 2 * Math.PI * r, celah = irisan.length > 1 ? 2 : 0
  let awal = 0
  const busur = irisan.map((x) => {
    const panjang = (x.total / total) * keliling
    const b = { ...x, panjang: Math.max(panjang - celah, 0.5), awal, persen: (x.total / total) * 100 }
    awal += panjang
    return b
  })
  const sorot = busur.find((b) => b.kategori === aktif)

  return (
    <div className="donat">
      <div className="donat-kanvas">
        <svg viewBox="0 0 180 180" role="img" aria-label={`Pengeluaran per kategori: ${busur.map((b) => `${b.kategori} ${Math.round(b.persen)}%`).join(', ')}`}>
          <circle cx="90" cy="90" r={r} className="donat-alas" />
          {busur.map((b) => (
            <circle key={b.kategori} cx="90" cy="90" r={r} fill="none" stroke={b.kategori === 'Kategori lain' ? '#9aa3b5' : warnaKategori(b.kategori)}
              strokeWidth={aktif === b.kategori ? 26 : 20} strokeDasharray={`${b.panjang} ${keliling}`} strokeDashoffset={-b.awal}
              transform="rotate(-90 90 90)" className="donat-iris" opacity={aktif && aktif !== b.kategori ? 0.35 : 1} />
          ))}
        </svg>
        <div className="donat-tengah" aria-hidden="true">
          <small>{sorot ? sorot.kategori : 'Total'}</small>
          <strong>{rupiah(sorot ? sorot.total : total)}</strong>
          {sorot && <small>{sorot.persen.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</small>}
        </div>
      </div>
      <ul className="donat-legenda">
        {busur.map((b) => (
          <li key={b.kategori} onMouseEnter={() => setAktif(b.kategori)} onMouseLeave={() => setAktif(null)}
            tabIndex={0} onFocus={() => setAktif(b.kategori)} onBlur={() => setAktif(null)}>
            <i style={{ background: b.kategori === 'Kategori lain' ? '#9aa3b5' : warnaKategori(b.kategori) }} />
            <span className="dl-nama">{b.kategori}<small>{b.jumlah} struk</small></span>
            <span className="dl-nilai"><strong>{rupiah(b.total)}</strong><small>{b.persen.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</small></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
