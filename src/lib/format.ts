const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']

function eja(n: number): string {
  if (n < 12) return SATUAN[n]
  if (n < 20) return `${eja(n - 10)} belas`
  if (n < 100) return `${eja(Math.floor(n / 10))} puluh ${eja(n % 10)}`
  if (n < 200) return `seratus ${eja(n - 100)}`
  if (n < 1000) return `${eja(Math.floor(n / 100))} ratus ${eja(n % 100)}`
  if (n < 2000) return `seribu ${eja(n - 1000)}`
  if (n < 1e6) return `${eja(Math.floor(n / 1000))} ribu ${eja(n % 1000)}`
  if (n < 1e9) return `${eja(Math.floor(n / 1e6))} juta ${eja(n % 1e6)}`
  if (n < 1e12) return `${eja(Math.floor(n / 1e9))} miliar ${eja(n % 1e9)}`
  return `${eja(Math.floor(n / 1e12))} triliun ${eja(n % 1e12)}`
}

/** 1250000 -> "satu juta dua ratus lima puluh ribu rupiah" */
export function terbilang(n: number): string {
  const bulat = Math.floor(Math.abs(n))
  if (bulat === 0) return 'nol rupiah'
  return `${eja(bulat).replace(/\s+/g, ' ').trim()} rupiah`
}

export function rupiah(n: number): string {
  return 'Rp' + new Intl.NumberFormat('id-ID').format(Math.floor(n))
}

/** "2026-12-08" -> "8 Desember 2026" */
export function tanggalIndo(iso: string): string {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

/** "2026-12-08" -> "8 Des 2026" (untuk tabel yang sempit) */
export function tanggalPendek(iso: string): string {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(d).replace('.', '')
}

export function hariIni(): string {
  const d = new Date()
  const pad = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Angka dari input bebas: "1.250.000" -> 1250000 */
export function angka(s: string | undefined): number {
  return Number((s ?? '').replace(/[^\d]/g, '')) || 0
}

export function bulanIni(): string {
  return hariIni().slice(0, 7)
}

/** "2026-11" -> "November 2026" */
export function namaBulan(ym: string): string {
  const d = new Date(`${ym}-01T00:00:00`)
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d)
}

export function persen(n: number): string {
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n)}%`
}

/** "lima puluh juta rupiah" -> "Lima Puluh Juta Rupiah" */
export function kapital(s: string): string {
  return s.replace(/(^|\s)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
}

/** 150000000 -> "150.000.000,-" (format nominal di invoice) */
export function nominal(n: number): string {
  return `${new Intl.NumberFormat('id-ID').format(Math.floor(n))},-`
}

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** Sama dengan server/lib/nomor.ts: 1, '2026-12-08', 'INV' -> '001/F/INV/XII/2026' */
export function formatNomor(urut: number, tanggal: string, jenis: 'INV' | 'KUI'): string {
  const [y, m] = tanggal.split('-')
  if (!urut || !y || !m) return ''
  return `${String(urut).padStart(3, '0')}/F/${jenis}/${ROMAWI[Number(m) - 1]}/${y}`
}

/** Pilihan admin fee tukar voucher (%). Samakan dengan ADMIN_FEE_VOUCHER di server/routes/voucher.ts */
export const ADMIN_FEE_VOUCHER = [1, 2, 5]

/** Laba tukar voucher = jumlah x admin fee (dibulatkan seperti di server) */
export function labaVoucher(jumlah: number, feePersen: number): number {
  return Math.round((jumlah * feePersen) / 100)
}
