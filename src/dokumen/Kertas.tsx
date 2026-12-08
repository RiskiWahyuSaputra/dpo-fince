import type { ReactNode } from 'react'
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
export function Kertas({ kop, kelas, children }: { kop: string; kelas: string; children: ReactNode }) {
  return (
    <article className={`kertas dok ${kelas}`} aria-label="Pratinjau dokumen">
      {kop && <img src={kop} alt="" className="kop-latar" />}
      <table className="halaman-kop">
        <thead><tr><td className="ruang-atas" /></tr></thead>
        <tfoot><tr><td className="ruang-bawah" /></tr></tfoot>
        <tbody><tr><td className="isi-kop">{children}</td></tr></tbody>
      </table>
    </article>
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
