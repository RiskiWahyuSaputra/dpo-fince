import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

export type Tema = 'light' | 'dark'
const KUNCI = 'tema'

/** Tema awal: pilihan tersimpan, kalau belum ada ikut pengaturan perangkat. Juga dipakai skrip di index.html. */
export function temaAwal(): Tema {
  const simpan = localStorage.getItem(KUNCI)
  if (simpan === 'light' || simpan === 'dark') return simpan
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(() => (document.documentElement.dataset.theme as Tema) || temaAwal())
  useEffect(() => {
    document.documentElement.dataset.theme = tema
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', tema === 'dark' ? '#151521' : '#f2f7ff')
  }, [tema])
  /**
   * Ganti tema dengan animasi lingkaran yang melebar dari titik tombol (View Transitions API).
   * Browser tanpa dukungan: warna memudar halus. Pengguna yang memilih kurangi gerakan: langsung ganti.
   */
  const ganti = (t: Tema, asal?: { x: number; y: number }) => {
    localStorage.setItem(KUNCI, t)
    const html = document.documentElement
    const terapkan = () => {
      flushSync(() => setTema(t))
      html.dataset.theme = t
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return terapkan()
    if (!document.startViewTransition) {
      html.classList.add('tema-berganti')
      terapkan()
      setTimeout(() => html.classList.remove('tema-berganti'), 450)
      return
    }
    const x = asal?.x ?? innerWidth / 2
    const y = asal?.y ?? innerHeight / 2
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const transisi = document.startViewTransition(terapkan)
    transisi.ready.then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }
  return { tema, ganti }
}
