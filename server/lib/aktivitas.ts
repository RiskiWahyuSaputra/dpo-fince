// Catat riwayat aktivitas. Kegagalan mencatat tidak boleh menggagalkan aksi utamanya.
import type { Request } from 'express'
import type { PoolConnection } from 'mysql2/promise'
import { exec } from '../db.ts'

export type Aksi = 'buat' | 'ubah' | 'hapus' | 'pulihkan' | 'hapus_permanen' | 'login' | 'login_dikunci' | 'unduh_backup'
export type Jenis = 'invoice' | 'kuitansi' | 'tukar_voucher' | 'pengeluaran' | 'perjalanan' | 'pengaturan' | 'berkas' | 'pengguna' | 'hak_akses' | 'sistem'

export async function catat(req: Request, aksi: Aksi, jenis: Jenis, objekId: number | null, ringkasan: string, c?: PoolConnection) {
  const p = req.pengguna
  const sql = 'INSERT INTO aktivitas (pengguna_id, pengguna_nama, aksi, jenis, objek_id, ringkasan) VALUES (?, ?, ?, ?, ?, ?)'
  const nilai = [p?.id ?? null, p?.nama ?? '', aksi, jenis, objekId, ringkasan.slice(0, 255)]
  try {
    if (c) await c.query(sql, nilai)
    else await exec(sql, nilai)
  } catch (e) {
    if (c) throw e // di dalam transaksi: biarkan transaksi gagal utuh
    console.error('Gagal mencatat aktivitas', e)
  }
}

export const rupiah = (n: number) => `Rp${Math.round(Number(n)).toLocaleString('id-ID')}`
