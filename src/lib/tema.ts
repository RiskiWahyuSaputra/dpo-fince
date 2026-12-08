import { useEffect, useState } from 'react'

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
  const ganti = (t: Tema) => {
    localStorage.setItem(KUNCI, t)
    setTema(t)
  }
  return { tema, ganti }
}
