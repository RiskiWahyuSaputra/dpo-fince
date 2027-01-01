import { useEffect, useRef, type ReactNode } from 'react'
import Ikon from './Ikon'

/** Sama dengan lama animasi tutup pop-up di index.css */
const LAMA_TUTUP = 180

/**
 * Pop-up besar untuk melihat invoice/kuitansi: kepala (judul + tombol aksi) tetap di atas, isi bisa di-scroll.
 * Saat dicetak hanya isi pop-up (dokumen) yang ikut, halaman di belakangnya disembunyikan (lihat dokumen.css).
 */
export default function DialogDokumen({ judul, sub, aksi, onTutup, children }: {
  judul: ReactNode
  sub?: ReactNode
  aksi?: ReactNode
  onTutup: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const isi = useRef<HTMLDivElement>(null)
  const menutup = useRef(false)
  // Tutup dengan animasi dulu, baru dilepas dari halaman oleh induknya
  const tutup = () => {
    if (menutup.current) return
    menutup.current = true
    ref.current?.close()
    const cepat = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(onTutup, cepat ? 0 : LAMA_TUTUP)
  }
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    // Fokus awal ke isi dokumen (bisa di-scroll dengan keyboard), bukan ke tombol tutup
    isi.current?.focus({ preventScroll: true })
    document.body.classList.add('dialog-dok-terbuka')
    return () => document.body.classList.remove('dialog-dok-terbuka')
  }, [])

  return (
    <dialog ref={ref} className="dialog-dok" aria-labelledby="judul-dok"
      onCancel={(e) => { e.preventDefault(); tutup() }}
      onClick={(e) => e.target === ref.current && tutup()}>
      <header className="dok-kepala layar-saja">
        <div className="dok-judul">
          <h2 id="judul-dok">{judul}</h2>
          {sub && <div className="dok-sub">{sub}</div>}
        </div>
        {aksi && <div className="dok-aksi">{aksi}</div>}
        <button type="button" className="dok-tutup" onClick={tutup} aria-label="Tutup"><Ikon nama="tutup" /></button>
      </header>
      <div ref={isi} className="dok-isi" tabIndex={-1}>{children}</div>
    </dialog>
  )
}
