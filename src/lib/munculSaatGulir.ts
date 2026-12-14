import { useEffect } from 'react'

/** Bagian halaman yang animasinya ditunda sampai terlihat di layar */
const SELEKTOR = '.content > section > *, .bagian-dash > *, .dashboard-grid > *, .stat-grid > *'
/** Elemen dianggap terlihat bila tepi atasnya sudah melewati 88% tinggi layar (termasuk yang sudah terlewat ke atas) */
const BATAS = 0.88

type Tunggu = { el: Element; cb: () => void }
const antrean = new Set<Tunggu>()
let rafId = 0

function cek() {
  rafId = 0
  const batas = window.innerHeight * BATAS
  for (const t of antrean) {
    if (!t.el.isConnected) { antrean.delete(t); continue }
    if (t.el.getBoundingClientRect().top < batas) { antrean.delete(t); t.cb() }
  }
}
const jadwalkan = () => { if (!rafId) rafId = requestAnimationFrame(cek) }
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', jadwalkan, { passive: true, capture: true })
  window.addEventListener('resize', jadwalkan, { passive: true })
}

const gerakDikurangi = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Layar pembuka (index.html) masih menutupi aplikasi? */
const splashAktif = () => {
  // Saat dimuat ulang, splash tidak ditampilkan (kelas "tanpa-splash") walau elemennya masih ada
  if (document.documentElement.classList.contains('tanpa-splash')) return false
  const el = document.getElementById('splash')
  return !!el && !el.classList.contains('selesai')
}

/** Panggil cb setelah layar pembuka mulai menghilang (langsung bila tidak ada). Mengembalikan fungsi batal. */
export function setelahSplash(cb: () => void): () => void {
  const el = document.getElementById('splash')
  if (!splashAktif() || !el) { cb(); return () => {} }
  const mo = new MutationObserver(() => { if (!splashAktif()) { mo.disconnect(); cb() } })
  mo.observe(el, { attributes: true, attributeFilter: ['class'] })
  mo.observe(document.body, { childList: true })
  return () => mo.disconnect()
}

/** Panggil cb sekali saat el terlihat (langsung bila sudah terlihat). Mengembalikan fungsi batal. */
export function saatTerlihat(el: Element, cb: () => void): () => void {
  let batal = () => {}
  const batalSplash = setelahSplash(() => {
    if (gerakDikurangi() || el.getBoundingClientRect().top < window.innerHeight * BATAS) { cb(); return }
    const t = { el, cb }
    antrean.add(t)
    batal = () => { antrean.delete(t) }
  })
  return () => { batalSplash(); batal() }
}

/**
 * Elemen yang saat muncul masih di bawah layar diberi kelas "belum-tampak" (tersembunyi, animasi ditahan).
 * Begitu di-scroll ke sana (atau dilewati dengan lompatan), kelasnya dilepas sehingga animasinya berjalan saat itu.
 * Elemen yang dimuat belakangan (mis. setelah data datang) ikut diperiksa.
 */
export function useMunculSaatGulir(kunci: string) {
  useEffect(() => {
    const wadah = document.querySelector<HTMLElement>('.content')
    if (!wadah || gerakDikurangi()) return
    const batal: (() => void)[] = []
    const periksa = () => {
      wadah.querySelectorAll<HTMLElement>(SELEKTOR).forEach((el) => {
        if (el.dataset.gulir || el.tagName === 'DIALOG') return
        el.dataset.gulir = '1'
        if (el.getBoundingClientRect().top < window.innerHeight * BATAS) return
        el.classList.add('belum-tampak')
        batal.push(saatTerlihat(el, () => el.classList.remove('belum-tampak')))
      })
    }
    periksa()
    let antre = 0
    const mo = new MutationObserver(() => { if (!antre) antre = requestAnimationFrame(() => { antre = 0; periksa() }) })
    mo.observe(wadah, { childList: true, subtree: true })
    return () => { mo.disconnect(); cancelAnimationFrame(antre); batal.forEach((f) => f()) }
  }, [kunci])
}
