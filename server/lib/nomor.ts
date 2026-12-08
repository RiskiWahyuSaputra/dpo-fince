import type { PoolConnection, RowDataPacket } from 'mysql2/promise'

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** 36, '2026-10-30', 'DR-FAT', 'INV' -> '036/DR-FAT/INV/X/2026' */
export function formatNomor(urut: number, tanggal: string, kode: string, jenis: string) {
  const [y, m] = tanggal.split('-')
  return `${String(urut).padStart(3, '0')}/${kode}/${jenis}/${ROMAWI[Number(m) - 1]}/${y}`
}

/** Nomor urut berikutnya untuk tabel invoice/kuitansi. Dengan koneksi transaksi, baris dikunci. */
export async function urutBerikut(conn: PoolConnection, tabel: 'invoice' | 'kuitansi', awal: number) {
  const [r] = await conn.query<RowDataPacket[]>(`SELECT COALESCE(MAX(nomor_urut), 0) AS maks FROM ${tabel} FOR UPDATE`)
  return Math.max(Number(r[0].maks) + 1, awal || 1)
}
