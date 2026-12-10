// Jadwal angsuran kasbon: dibagi rata per bulan, sisa pembulatan masuk ke angsuran terakhir.
// Pembayaran (kuitansi) dialokasikan berurutan ke angsuran ke-1, ke-2, dst.
import { hariIni } from './format'

export type StatusAngsuran = 'lunas' | 'sebagian' | 'terlambat' | 'belum'
export type Angsuran = { ke: number; jatuh_tempo: string; jumlah: number; terbayar: number; status: StatusAngsuran }

/** '2026-01-31' + 1 bulan -> '2026-02-28' (tanggal dijepit ke akhir bulan) */
export function tambahBulan(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  const ty = Math.floor(total / 12), tm = total % 12
  const akhir = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate()
  return `${ty}-${String(tm + 1).padStart(2, '0')}-${String(Math.min(d, akhir)).padStart(2, '0')}`
}

export function jadwalAngsuran(total: number, kali: number, mulai: string, dibayar = 0, hari = hariIni()): Angsuran[] {
  if (!kali || kali < 1 || !mulai || total <= 0) return []
  const per = Math.floor(total / kali)
  let sisaBayar = Math.max(0, dibayar)
  return Array.from({ length: kali }, (_, i) => {
    const jumlah = i === kali - 1 ? total - per * (kali - 1) : per
    const terbayar = Math.min(jumlah, sisaBayar)
    sisaBayar -= terbayar
    const jatuh_tempo = tambahBulan(mulai, i)
    const status: StatusAngsuran = terbayar >= jumlah ? 'lunas' : jatuh_tempo < hari ? 'terlambat' : terbayar > 0 ? 'sebagian' : 'belum'
    return { ke: i + 1, jatuh_tempo, jumlah, terbayar, status }
  })
}

/** Angsuran pertama yang belum lunas (untuk tombol bayar / isi otomatis kuitansi) */
export const angsuranBerikut = (j: Angsuran[]) => j.find((a) => a.status !== 'lunas')

export const LABEL_STATUS: Record<StatusAngsuran, { teks: string; kelas: string }> = {
  lunas: { teks: 'Lunas', kelas: 'label-hijau' },
  sebagian: { teks: 'Sebagian', kelas: 'label-kuning' },
  terlambat: { teks: 'Terlambat', kelas: 'label-merah' },
  belum: { teks: 'Belum', kelas: 'label-abu' },
}
