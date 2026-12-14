import { useEffect } from 'react'

/** Bagian halaman yang animasinya ditunda sampai terlihat di layar */
const SELEKTOR = '.content > section > *, .bagian-dash > *, .dashboard-grid > *, .stat-grid > *'

/*
 * Prinsip: isi halaman TIDAK PERNAH disembunyikan oleh skrip ini.
 * Bagian yang masih di bawah layar hanya diberi kelas "nanti" (animasinya dimatikan, isinya tetap tampil).
 * Saat bagian itu hampir masuk layar, kelasnya dilepas sehingga animasi masuknya diputar.
 * Bila pemicunya terlewat (event scroll tidak terkirim, dsb.), akibat terburuknya hanya tanpa animasi,
 * bukan bagian yang kosong/putih.
 */

type Tunggu = { el: Element; cb: () => void }
const antrean = new Set<Tunggu>()
let rafId = 0
let jaga = 0

const tinggiLayar = () => Math.max(window.innerHeight, window.visualViewport?.height ?? 0, document.documentElement.clientHeight)
/** Sudah (hampir) masuk layar, atau sudah terlewat ke atas */
const terlihat = (el: Element) => el.getBoundingClientRect().top < tinggiLayar() + 40

function cek() {
  rafId = 0
  for (const t of antrean) {
    if (!t.el.isConnected) { antrean.delete(t); continue }
    if (terlihat(t.el)) { antrean.delete(t); t.cb() }
  }
  if (!antrean.size && jaga) { clearInterval(jaga); jaga = 0 }
}
const jadwalkan = () => { if (!rafId) rafId = requestAnimationFrame(cek) }
const mulaiJaga = () => { if (!jaga) jaga = window.setInterval(cek, 250) }
if (typeof window !== 'undefined') {
  for (const ev of ['scroll', 'scrollend', 'touchmove', 'touchend', 'wheel'] as const) window.addEventListener(ev, jadwalkan, { passive: true, capture: true })
  window.addEventListener('resize', jadwalkan, { passive: true })
  window.visualViewport?.addEventListener('resize', jadwalkan, { passive: true })
  window.visualViewport?.addEventListener('scroll', jadwalkan, { passive: true })
}

const gerakDikurangi = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* index.html memasang kelas "splash-tampil" di <html> hanya selama layar pembuka tampil */
const splashAktif = () => document.documentElement.classList.contains('splash-tampil')

/** Panggil cb setelah layar pembuka mulai menghilang (langsung bila tidak ada). Mengembalikan fungsi batal. */
export function setelahSplash(cb: () => void): () => void {
  if (!splashAktif()) { cb(); return () => {} }
  let selesai = false
  const jalan = () => { if (selesai || splashAktif()) return; selesai = true; mo.disconnect(); clearInterval(t); cb() }
  const mo = new MutationObserver(jalan)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const t = window.setInterval(jalan, 500)
  return () => { selesai = true; mo.disconnect(); clearInterval(t) }
}

/** Panggil cb sekali saat el (hampir) terlihat (langsung bila sudah). Mengembalikan fungsi batal. */
export function saatTerlihat(el: Element, cb: () => void): () => void {
  let batal = () => {}
  const batalSplash = setelahSplash(() => {
    if (gerakDikurangi() || terlihat(el)) { cb(); return }
    const t = { el, cb }
    antrean.add(t)
    mulaiJaga()
    batal = () => { antrean.delete(t) }
  })
  return () => { batalSplash(); batal() }
}

/** Animasi masuk tiap bagian diputar saat bagian itu di-scroll ke layar */
export function useMunculSaatGulir(kunci: string) {
  useEffect(() => {
    const wadah = document.querySelector<HTMLElement>('.content')
    if (!wadah || gerakDikurangi()) return
    const ditandai = new Set<HTMLElement>()
    const batal: (() => void)[] = []
    const lepas = (el: HTMLElement) => { el.classList.remove('nanti'); ditandai.delete(el) }
    const periksa = () => {
      wadah.querySelectorAll<HTMLElement>(SELEKTOR).forEach((el) => {
        if (el.dataset.gulir || el.tagName === 'DIALOG') return
        el.dataset.gulir = '1'
        if (terlihat(el)) return
        el.classList.add('nanti')
        ditandai.add(el)
        batal.push(saatTerlihat(el, () => lepas(el)))
      })
    }
    periksa()
    let antre = 0
    const mo = new MutationObserver(() => { if (!antre) antre = requestAnimationFrame(() => { antre = 0; periksa(); cek() }) })
    mo.observe(wadah, { childList: true, subtree: true })
    return () => {
      mo.disconnect()
      cancelAnimationFrame(antre)
      batal.forEach((f) => f())
      // Jangan tinggalkan tanda pada elemen yang masih dipakai halaman berikutnya
      ditandai.forEach((el) => { el.classList.remove('nanti'); delete el.dataset.gulir })
    }
  }, [kunci])
}
