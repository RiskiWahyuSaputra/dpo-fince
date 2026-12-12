// Daftar izin (hak akses). Samakan dengan src/lib/izin.ts (label untuk tampilan).
// Peran bawaan "Admin" (sistem = 1) selalu memiliki semua izin, termasuk izin baru di masa depan.
export const IZIN = [
  'dashboard.lihat',
  'invoice.lihat', 'invoice.kelola', 'invoice.hapus',
  'kuitansi.lihat', 'kuitansi.kelola', 'kuitansi.hapus',
  'voucher.lihat', 'voucher.kelola', 'voucher.hapus',
  'pengeluaran.lihat', 'pengeluaran.kelola', 'pengeluaran.hapus',
  'template.kelola',
  'pengguna.kelola',
  'hak_akses.kelola',
  'riwayat.lihat',
  'sampah.kelola',
  'backup.unduh',
] as const
export type Izin = (typeof IZIN)[number]

/** Izin peran Staf bawaan: input dan ubah data, tanpa hapus dan pengaturan */
export const IZIN_STAF: Izin[] = [
  'dashboard.lihat',
  'invoice.lihat', 'invoice.kelola',
  'kuitansi.lihat', 'kuitansi.kelola',
  'voucher.lihat', 'voucher.kelola',
  'pengeluaran.lihat', 'pengeluaran.kelola',
]

/** Baca kolom izin (JSON) dan buang izin yang tidak dikenal */
export function bacaIzin(json: unknown, sistem: unknown): Izin[] {
  if (Number(sistem)) return [...IZIN]
  try {
    const d = JSON.parse(String(json ?? '[]'))
    return Array.isArray(d) ? IZIN.filter((x) => d.includes(x)) : []
  } catch {
    return []
  }
}
