import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useData } from '../lib/useData'

/** Gambar yang sudah diunggah di Pengaturan: kop (latar A4), ttd, stempel */
export function useGambar() {
  const { data } = useData<{ kunci: string; diubah_pada: string }[]>('/berkas')
  // URL berisi waktu ubah agar gambar baru langsung tampil setelah diganti
  const src = (k: string) => {
    const b = data?.find((x) => x.kunci === k)
    return b ? `/api/berkas/${k}?v=${encodeURIComponent(b.diubah_pada)}` : ''
  }
  return { kop: src('kop'), ttd: src('ttd'), stempel: src('stempel') }
}

/**
 * Kertas A4. Kop (header + footer) adalah satu gambar A4 penuh di belakang isi.
 * thead/tfoot kosong memberi ruang atas dan bawah di setiap halaman cetak, sehingga isi tidak menimpa kop.
 */
/** Ruang isi (mm) dari Pengaturan; nilai bawaan cocok dengan kop Master Regional */
function mm(v: string | undefined, bawaan: number) {
  const n = Number(v)
  return `${Number.isFinite(n) && v !== '' && v != null ? Math.min(Math.max(n, 0), 120) : bawaan}mm`
}

export function Kertas({ kop, kelas, set, children }: { kop: string; kelas: string; set: Record<string, string>; children: ReactNode }) {
  // Di layar, kertas A4 (210 mm ≈ 794 px) diperkecil mengikuti lebar wadah; saat dicetak tetap 100%.
  // Pakai transform: scale (bukan CSS zoom): Safari iPhone tidak mengecilkan semua teks dengan zoom,
  // sehingga teks tebal tetap besar dan tata letak berantakan. Tinggi wadah diatur manual karena
  // transform tidak mengubah ruang yang ditempati elemen.
  const wadah = useRef<HTMLDivElement>(null)
  const kertas = useRef<HTMLElement>(null)
  const [skala, setSkala] = useState(1)
  const [tinggi, setTinggi] = useState<number>()
  useLayoutEffect(() => {
    const el = wadah.current, k = kertas.current
    if (!el || !k) return
    const ukur = () => {
      const s = Math.min(1, el.clientWidth / 794)
      setSkala(s)
      setTinggi(s < 1 ? k.offsetHeight * s : undefined)
    }
    ukur()
    const ro = new ResizeObserver(ukur)
    ro.observe(el)
    ro.observe(k)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={wadah} className={skala < 1 ? 'pratinjau diperkecil' : 'pratinjau'} style={{ height: tinggi }}>
    <article ref={kertas} className={`kertas dok ${kelas}`} aria-label="Pratinjau dokumen" style={{ '--skala': skala, '--kop-atas': mm(set.kop_ruang_atas, 55), '--kop-bawah': mm(set.kop_ruang_bawah, 38), '--kop-samping': mm(set.kop_ruang_samping, 25) } as CSSProperties}>
      {kop && <img src={kop} alt="" className="kop-latar" />}
      <table className="halaman-kop">
        <thead><tr><td className="ruang-atas" /></tr></thead>
        <tfoot><tr><td className="ruang-bawah" /></tr></tfoot>
        <tbody><tr><td className="isi-kop">{children}</td></tr></tbody>
      </table>
    </article>
    </div>
  )
}

/** Gambar stempel dan tanda tangan yang saling menumpuk, seperti di dokumen asli */
export function StempelTtd({ ttd, stempel }: { ttd: string; stempel: string }) {
  return (
    <div className="stempel-ttd">
      {stempel && <img src={stempel} alt="" className="dok-stempel" />}
      {ttd && <img src={ttd} alt="" className="dok-ttd" />}
    </div>
  )
}
