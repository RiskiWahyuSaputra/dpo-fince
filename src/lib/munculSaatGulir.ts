import { useEffect } from 'react'

/** Bagian halaman yang animasinya ditunda sampai terlihat di layar */
const SELEKTOR = '.content > section > *, .bagian-dash > *, .dashboard-grid > *, .stat-grid > *'

type Tunggu = { el: Element; cb: () => void }
const antrean = new Set<Tunggu>()
let rafId = 0

let jaga = 0

const tinggiLayar = () => Math.max(window.innerHeight, window.visualViewport?.height ?? 0, document.documentElement.clientHeight)
/** Terlihat bila sudah masuk layar minimal 16px dari bawah, atau sudah terlewat ke atas (scroll lompat) */
const terlihat = (el: Element) => el.getBoundingClientRect().top < tinggiLayar() - 16

function cek() {
  rafId = 0
  for (const t of antrean) {
    if (!t.el.isConnected) { antrean.delete(t); continue }
    if (terlihat(t.el)) { antrean.delete(t); t.cb() }
  }
  if (!antrean.size && jaga) { clearInterval(jaga); jaga = 0 }
}
const jadwalkan = () => { if (!rafId) rafId = requestAnimationFrame(cek) }
/* Selain event scroll, periksa juga secara berkala selama masih ada yang menunggu.
   Safari iPhone tidak selalu mengirim event scroll (mis. saat momentum), dan isi bisa bergeser
   setelah data dimuat tanpa scroll sama sekali; tanpa ini bagian tersebut bisa tetap transparan. */
const mulaiJaga = () => { if (!jaga) jaga = window.setInterval(cek, 300) }
if (typeof window !== 'undefined') {
  for (const ev of ['scroll', 'scrollend', 'touchmove', 'touchend', 'wheel'] as const) window.addEventListener(ev, jadwalkan, { passive: true, capture: true })
  window.addEventListener('resize', jadwalkan, { passive: true })
  window.visualViewport?.addEventListener('resize', jadwalkan, { passive: true })
  window.visualViewport?.addEventListener('scroll', jadwalkan, { passive: true })
}

const gerakDikurangi = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Layar pembuka (index.html) masih menutupi aplikasi? */
/* index.html memasang kelas "splash-tampil" di <html> hanya selama layar pembuka benar-benar tampil */
const splashAktif = () => document.documentElement.classList.contains('splash-tampil')

/** Panggil cb setelah layar pembuka mulai menghilang (langsung bila tidak ada). Mengembalikan fungsi batal. */
export function setelahSplash(cb: () => void): () => void {
  if (!splashAktif()) { cb(); return () => {} }
  let selesai = false
  const jalan = () => { if (selesai || splashAktif()) return; selesai = true; mo.disconnect(); clearInterval(t); cb() }
  const mo = new MutationObserver(jalan)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const t = window.setInterval(jalan, 500) // cadangan bila perubahan kelas terlewat
  return () => { selesai = true; mo.disconnect(); clearInterval(t) }
}

/** Panggil cb sekali saat el terlihat (langsung bila sudah terlihat). Mengembalikan fungsi batal. */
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
        if (terlihat(el)) return
        el.classList.add('belum-tampak')
        batal.push(saatTerlihat(el, () => el.classList.remove('belum-tampak')))
      })
    }
    periksa()
    let antre = 0
    const mo = new MutationObserver(() => { if (!antre) antre = requestAnimationFrame(() => { antre = 0; periksa(); cek() }) })
    mo.observe(wadah, { childList: true, subtree: true })
    return () => { mo.disconnect(); cancelAnimationFrame(antre); batal.forEach((f) => f()) }
  }, [kunci])
}
