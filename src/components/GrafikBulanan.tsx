import { useLayoutEffect, useRef, useState } from 'react'
import { rupiah } from '../lib/format'

export type BarisBulan = { bulan: number; tagihan: number; diterima: number; jumlah_invoice: number; jumlah_kuitansi: number }

const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const NAMA_BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** 150000000 -> "150 jt", 1200000000 -> "1,2 M" untuk label sumbu */
function ringkas(n: number) {
  const f = (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  if (n >= 1e9) return `${f(n / 1e9)} M`
  if (n >= 1e6) return `${f(n / 1e6)} jt`
  if (n >= 1e3) return `${f(n / 1e3)} rb`
  return f(n)
}

/** Kelipatan "bagus" (1, 2, 2.5, 5 × 10^k) agar garis bantu sumbu Y mudah dibaca */
function skalaAtas(maks: number) {
  if (maks <= 0) return { atas: 1, langkah: 0.25 }
  const kasar = maks / 4
  const pangkat = 10 ** Math.floor(Math.log10(kasar))
  const langkah = [1, 2, 2.5, 5, 10].map((m) => m * pangkat).find((v) => v >= kasar)!
  return { atas: langkah * Math.ceil(maks / langkah), langkah }
}

/** Batang dengan ujung atas membulat 4 px, alas rata di garis dasar */
function batang(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/** Grafik batang berkelompok: tagihan (invoice) dan uang diterima (kuitansi) per bulan, satu sumbu Rupiah */
export default function GrafikBulanan({ data }: { data: BarisBulan[] }) {
  const wadah = useRef<HTMLDivElement>(null)
  const [lebar, setLebar] = useState(720)
  const [aktif, setAktif] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = wadah.current
    if (!el) return
    const ukur = () => setLebar(el.clientWidth)
    ukur()
    const ro = new ResizeObserver(ukur)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const tinggi = 260
  const kiri = 56, kanan = 8, atasP = 12, bawahP = 28
  const lebarPlot = Math.max(lebar - kiri - kanan, 200)
  const tinggiPlot = tinggi - atasP - bawahP
  const maks = Math.max(...data.map((d) => Math.max(d.tagihan, d.diterima)), 0)
  const { atas, langkah } = skalaAtas(maks)
  const y = (v: number) => atasP + tinggiPlot - (v / atas) * tinggiPlot
  const kolom = lebarPlot / 12
  const wBatang = Math.max(Math.min(kolom * 0.3, 22), 3)
  const garis = Array.from({ length: Math.round(atas / langkah) + 1 }, (_, i) => i * langkah)
  const kosong = maks === 0
  const d = aktif != null ? data[aktif] : null
  const xTooltip = aktif != null ? kiri + kolom * aktif + kolom / 2 : 0

  return (
    <div className="grafik">
      <div className="legenda">
        <span><i className="seri seri-1" />Tagihan (invoice)</span>
        <span><i className="seri seri-2" />Uang diterima (kuitansi)</span>
      </div>
      <div ref={wadah} className="grafik-kanvas" onMouseLeave={() => setAktif(null)}>
        <svg width={lebar} height={tinggi} role="img" aria-label="Grafik tagihan dan uang diterima per bulan. Angka lengkap ada di tabel rekap bulanan.">
          {garis.map((v) => (
            <g key={v}>
              <line x1={kiri} x2={kiri + lebarPlot} y1={y(v)} y2={y(v)} className={v === 0 ? 'grafik-dasar' : 'grafik-garis'} />
              <text x={kiri - 8} y={y(v)} dy="0.32em" textAnchor="end" className="grafik-teks">{kosong ? '' : ringkas(v)}</text>
            </g>
          ))}
          {data.map((b, i) => {
            const cx = kiri + kolom * i + kolom / 2
            return (
              <g key={b.bulan}>
                {aktif === i && <rect x={kiri + kolom * i} y={atasP} width={kolom} height={tinggiPlot} className="grafik-sorot" />}
                {b.tagihan > 0 && <path d={batang(cx - wBatang - 1, y(b.tagihan), wBatang, y(0) - y(b.tagihan))} className="seri-1" />}
                {b.diterima > 0 && <path d={batang(cx + 1, y(b.diterima), wBatang, y(0) - y(b.diterima))} className="seri-2" />}
                <text x={cx} y={tinggi - 8} textAnchor="middle" className="grafik-teks">{kolom < 36 ? NAMA_BULAN[i].charAt(0) : NAMA_BULAN[i]}</text>
                {/* area sentuh selebar kolom, lebih besar dari batangnya */}
                <rect x={kiri + kolom * i} y={atasP} width={kolom} height={tinggiPlot + bawahP} fill="transparent"
                  tabIndex={0} aria-label={`${NAMA_BULAN_PANJANG[i]}: tagihan ${rupiah(b.tagihan)}, diterima ${rupiah(b.diterima)}`}
                  onMouseEnter={() => setAktif(i)} onFocus={() => setAktif(i)} onBlur={() => setAktif(null)} />
              </g>
            )
          })}
        </svg>
        {kosong && <p className="grafik-kosong">Belum ada invoice atau kuitansi di tahun ini.</p>}
        {d && aktif != null && (
          <div className="grafik-tooltip" style={{ left: Math.min(Math.max(xTooltip, 110), lebar - 110) }}>
            <strong>{NAMA_BULAN_PANJANG[aktif]}</strong>
            <span><i className="seri seri-1" />Tagihan <b>{rupiah(d.tagihan)}</b></span>
            <span><i className="seri seri-2" />Diterima <b>{rupiah(d.diterima)}</b></span>
            <small>{d.jumlah_invoice} invoice · {d.jumlah_kuitansi} kuitansi</small>
          </div>
        )}
      </div>
    </div>
  )
}

export { NAMA_BULAN_PANJANG }
