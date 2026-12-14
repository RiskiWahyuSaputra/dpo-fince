import { useEffect, useRef, useState } from 'react'
import { KUNCI_SAMBUT, useAuth } from '../lib/auth'
import Ikon from './Ikon'

const LAMA = 4200

function salam(jam: number) {
  if (jam < 11) return 'Selamat pagi'
  if (jam < 15) return 'Selamat siang'
  if (jam < 18) return 'Selamat sore'
  return 'Selamat malam'
}

/** Popup sambutan sekali setelah berhasil masuk; tutup sendiri setelah beberapa detik */
export default function SambutanMasuk() {
  const { pengguna } = useAuth()
  const ref = useRef<HTMLDialogElement>(null)
  const [tampil, setTampil] = useState(() => {
    try {
      const ada = sessionStorage.getItem(KUNCI_SAMBUT) === '1'
      sessionStorage.removeItem(KUNCI_SAMBUT)
      return ada
    } catch { return false }
  })
  const [tutup, setTutup] = useState(false)

  useEffect(() => {
    if (!tampil) return
    ref.current?.showModal()
    const t = setTimeout(() => setTutup(true), LAMA)
    return () => clearTimeout(t)
  }, [tampil])

  // Animasi keluar dulu, baru dialog ditutup
  useEffect(() => {
    if (!tutup) return
    const t = setTimeout(() => { ref.current?.close(); setTampil(false) }, 260)
    return () => clearTimeout(t)
  }, [tutup])

  if (!tampil || !pengguna) return null
  const sekarang = new Date()
  const tanggal = sekarang.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <dialog ref={ref} className={tutup ? 'sambutan keluar' : 'sambutan'} aria-labelledby="sambutan-judul"
      onCancel={(e) => { e.preventDefault(); setTutup(true) }}
      onClick={(e) => e.target === e.currentTarget && setTutup(true)}>
      <div className="sambutan-isi">
        <div className="sambutan-hias" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
        </div>
        <div className="sambutan-logo">
          <img src="/icons/logo.png" alt="" width={56} height={56} />
          <span className="sambutan-cek"><Ikon nama="cek" /></span>
        </div>
        <p className="sambutan-kecil">Berhasil masuk</p>
        <h2 id="sambutan-judul">{salam(sekarang.getHours())}, {pengguna.nama.split(' ')[0]}!</h2>
        <p className="sambutan-ket">{pengguna.peran} · {tanggal}</p>
        <button type="button" className="btn-utama sambutan-tombol" onClick={() => setTutup(true)} autoFocus>
          Mulai bekerja<Ikon nama="panah" />
        </button>
        <span className="sambutan-waktu" style={{ '--lama': `${LAMA}ms` } as React.CSSProperties} aria-hidden="true" />
      </div>
    </dialog>
  )
}
