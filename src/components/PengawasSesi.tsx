// Logout otomatis bila tidak aktif. Aktivitas (klik, ketik, gulir, sentuh) dibagi antar tab lewat localStorage,
// dan dikirim ke server sesekali (/auth/aktif) karena batas waktunya juga dijaga di server.
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useIsiTetap } from '../lib/useIsiTetap'
import Ikon from './Ikon'

const KUNCI = 'dpo_aktif_terakhir'
const PERINGATAN_DETIK = 60
const JEDA_KIRIM_MS = 60_000

const bacaTerakhir = () => Number(localStorage.getItem(KUNCI)) || Date.now()

export default function PengawasSesi() {
  const { pengguna, logout } = useAuth()
  const menit = pengguna?.diam_menit ?? 0
  const [sisa, setSisa] = useState<number | null>(null)
  const sisaTampil = useIsiTetap(sisa)
  const dialog = useRef<HTMLDialogElement>(null)
  const kirimTerakhir = useRef(0)
  const peringatan = useRef(false)

  const tandai = useCallback((paksa = false) => {
    if (peringatan.current && !paksa) return
    localStorage.setItem(KUNCI, String(Date.now()))
    if (Date.now() - kirimTerakhir.current > JEDA_KIRIM_MS) {
      kirimTerakhir.current = Date.now()
      api.post('/auth/aktif').catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (!menit) return
    localStorage.setItem(KUNCI, String(Date.now()))
    kirimTerakhir.current = Date.now()
    let jeda = 0
    const aktif = () => {
      if (jeda) return
      jeda = window.setTimeout(() => { jeda = 0 }, 5000)
      tandai()
    }
    const peristiwa = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const
    peristiwa.forEach((p) => window.addEventListener(p, aktif, { passive: true, capture: true }))

    const cek = () => {
      const lewat = (Date.now() - bacaTerakhir()) / 1000
      const batas = menit * 60
      if (lewat >= batas) {
        logout(`Anda otomatis keluar karena tidak aktif lebih dari ${menit >= 60 ? `${menit / 60} jam` : `${menit} menit`}. Silakan masuk lagi.`)
        return
      }
      const s = Math.ceil(batas - lewat)
      if (s <= PERINGATAN_DETIK) {
        peringatan.current = true
        setSisa(s)
        if (!dialog.current?.open) dialog.current?.showModal()
      } else if (peringatan.current) {
        // Tab lain sudah aktif lagi
        peringatan.current = false
        setSisa(null)
        dialog.current?.close()
      }
    }
    const t = window.setInterval(cek, 1000)
    document.addEventListener('visibilitychange', cek)
    return () => {
      window.clearInterval(t)
      window.clearTimeout(jeda)
      document.removeEventListener('visibilitychange', cek)
      peristiwa.forEach((p) => window.removeEventListener(p, aktif, { capture: true }))
    }
  }, [menit, logout, tandai])

  const tetap = () => {
    peringatan.current = false
    kirimTerakhir.current = 0
    tandai(true)
    setSisa(null)
    dialog.current?.close()
  }

  if (!menit) return null
  return (
    <dialog ref={dialog} className="dialog-konfirmasi" aria-labelledby="judul-sesi" onCancel={(e) => { e.preventDefault(); tetap() }}>
      {sisaTampil !== null && (
        <div className="dialog-isi">
          <span className="dialog-ikon dialog-ikon-info"><Ikon nama="kunci" /></span>
          <h2 id="judul-sesi">Masih di sana?</h2>
          <p>Demi keamanan, Anda akan keluar otomatis dalam <strong>{sisaTampil} detik</strong> karena tidak ada aktivitas.</p>
          <div className="dialog-aksi">
            <button type="button" className="btn-kedua" onClick={() => logout()}>Keluar</button>
            <button type="button" className="btn-utama" onClick={tetap} autoFocus>Tetap masuk</button>
          </div>
        </div>
      )}
    </dialog>
  )
}
