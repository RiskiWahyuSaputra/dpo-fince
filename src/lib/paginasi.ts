import { useState } from 'react'

/**
 * Pagination di sisi klien. `kunci` = filter aktif (mis. bulan + cari): saat berubah, kembali ke halaman 1.
 * Total/ringkasan tetap dihitung dari semua data, hanya baris tabel yang dipotong per halaman.
 */
export function usePaginasi<T>(items: T[] | null | undefined, kunci: string, awal = 10) {
  const [per, setPer] = useState(awal)
  const [posisi, setPosisi] = useState({ kunci, halaman: 1 })
  // Filter berubah -> mulai lagi dari halaman 1 (diturunkan saat render, tanpa efek)
  const halamanDiminta = posisi.kunci === kunci ? posisi.halaman : 1
  const total = items?.length ?? 0
  const jumlahHalaman = Math.max(1, Math.ceil(total / per))
  const halaman = Math.min(halamanDiminta, jumlahHalaman) // mis. setelah menghapus baris terakhir di halaman terakhir
  const dari = total ? (halaman - 1) * per : 0
  return {
    isi: items?.slice(dari, dari + per) ?? [],
    halaman, jumlahHalaman, total, per,
    dari: total ? dari + 1 : 0,
    sampai: Math.min(dari + per, total),
    ke: (h: number) => setPosisi({ kunci, halaman: Math.min(Math.max(1, h), jumlahHalaman) }),
    ubahPer: (n: number) => { setPer(n); setPosisi({ kunci, halaman: 1 }) },
  }
}

export type DataPaginasi = ReturnType<typeof usePaginasi>
