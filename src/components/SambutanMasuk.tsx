import { useEffect, useState } from 'react'
import { KUNCI_SAMBUT, useAuth } from '../lib/auth'
import { setelahSplash } from '../lib/munculSaatGulir'
import Ikon from './Ikon'

const LAMA = 4500

function salam(jam: number) {
  if (jam < 11) return 'Selamat pagi'
  if (jam < 15) return 'Selamat siang'
  if (jam < 18) return 'Selamat sore'
  return 'Selamat malam'
}

/** Sambutan kecil di pojok kanan atas, sekali setelah berhasil masuk. Tidak menutupi layar dan tidak menghalangi klik. */
export default function SambutanMasuk() {
  const { pengguna } = useAuth()
  const [tampil, setTampil] = useState(() => {
    try {
      const ada = sessionStorage.getItem(KUNCI_SAMBUT) === '1'
      sessionStorage.removeItem(KUNCI_SAMBUT)
      return ada
    } catch { return false }
  })
  const [keluar, setKeluar] = useState(false)
  // Tunggu layar pembuka hilang agar sambutan tidak tertutup
  const [siap, setSiap] = useState(false)
  useEffect(() => (tampil ? setelahSplash(() => setSiap(true)) : undefined), [tampil])

  useEffect(() => {
    if (!tampil || !siap) return
    const t = setTimeout(() => setKeluar(true), LAMA)
    return () => clearTimeout(t)
  }, [tampil, siap])
  useEffect(() => {
    if (!keluar) return
    const t = setTimeout(() => setTampil(false), 300)
    return () => clearTimeout(t)
  }, [keluar])

  if (!tampil || !siap || !pengguna) return null
  const sekarang = new Date()
  const tanggal = sekarang.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className={keluar ? 'sambutan keluar' : 'sambutan'} role="status">
      <span className="sambutan-logo" aria-hidden="true">
        <img src="/icons/logo.png" alt="" width={30} height={30} />
        <span className="sambutan-cek"><Ikon nama="cek" /></span>
      </span>
      <span className="sambutan-teks">
        <strong>{salam(sekarang.getHours())}, {pengguna.nama.split(' ')[0]}!</strong>
        <small>Berhasil masuk sebagai {pengguna.peran} · {tanggal}</small>
      </span>
      <button type="button" className="notif-tutup" onClick={() => setKeluar(true)} aria-label="Tutup sambutan"><Ikon nama="tutup" /></button>
      <span className="sambutan-waktu" style={{ '--lama': `${LAMA}ms` } as React.CSSProperties} aria-hidden="true" />
    </div>
  )
}
