import type ExcelJS from 'exceljs'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** Nilai mentah sel: hasil rumus, rich text, hyperlink -> nilai biasa */
export function nilaiSel(c: ExcelJS.Cell | undefined): unknown {
  let v: unknown = c?.value
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    const o = v as Record<string, unknown>
    if ('result' in o) v = o.result
    else if ('richText' in o) v = (o.richText as { text: string }[]).map((t) => t.text).join('')
    else if ('text' in o) v = o.text
    else if ('error' in o) v = null
  }
  return v ?? null
}

export function teks(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return tanggalIndoUTC(v)
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v)
  return String(v).replace(/\s+/g, ' ').trim()
}

export function angka(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const n = Number(v.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.'))
    return v.trim() && Number.isFinite(n) ? n : null
  }
  return null
}

/** Tanggal Excel (UTC) -> 'YYYY-MM-DD' */
export function isoTanggal(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10)
  return null
}

export function tanggalIndoUTC(d: Date): string {
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export function nomorBulan(nama: string): number | null {
  const i = BULAN.findIndex((b) => b.toUpperCase() === nama.trim().toUpperCase())
  return i < 0 ? null : i + 1
}

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** '259/DR-BDV/FFPK/XI/2026' -> '2026-11-01' (dipakai bila kolom tanggal kosong) */
export function tanggalDariNomor(nomor: string): string | null {
  const m = /\/([IVX]+)\/(\d{4})\s*$/.exec(nomor)
  if (!m) return null
  const b = ROMAWI.indexOf(m[1])
  return b < 0 ? null : `${m[2]}-${String(b + 1).padStart(2, '0')}-01`
}
