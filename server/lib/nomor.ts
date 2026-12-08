import type { PoolConnection, RowDataPacket } from 'mysql2/promise'

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** 1, '2026-12-08', 'INV' -> '001/F/INV/XII/2026' (bulan dalam angka Romawi) */
export function formatNomor(urut: number, tanggal: string, jenis: 'INV' | 'KUI') {
  const [y, m] = tanggal.split('-')
  return `${String(urut).padStart(3, '0')}/F/${jenis}/${ROMAWI[Number(m) - 1]}/${y}`
}

/** Nomor urut berikutnya = nomor terbesar yang sudah ada + 1. Dengan koneksi transaksi, baris dikunci. */
export async function urutBerikut(conn: PoolConnection, tabel: 'invoice' | 'kuitansi') {
  const [r] = await conn.query<RowDataPacket[]>(`SELECT COALESCE(MAX(nomor_urut), 0) AS maks FROM ${tabel} FOR UPDATE`)
  return Number(r[0].maks) + 1
}
