// Label izin untuk tampilan. Daftar dan penjagaannya ada di server (server/lib/izin.ts); samakan bila menambah izin.
export type Izin =
  | 'dashboard.lihat'
  | 'invoice.lihat' | 'invoice.kelola' | 'invoice.hapus'
  | 'kuitansi.lihat' | 'kuitansi.kelola' | 'kuitansi.hapus'
  | 'voucher.lihat' | 'voucher.kelola' | 'voucher.hapus'
  | 'pengeluaran.lihat' | 'pengeluaran.kelola' | 'pengeluaran.hapus'
  | 'template.kelola' | 'pengguna.kelola' | 'hak_akses.kelola'
  | 'riwayat.lihat' | 'sampah.kelola' | 'backup.unduh'

export type GrupIzin = { judul: string; izin: { kode: Izin; label: string; ket?: string }[] }

export const GRUP_IZIN: GrupIzin[] = [
  { judul: 'Dashboard', izin: [{ kode: 'dashboard.lihat', label: 'Lihat dashboard', ket: 'Angka yang tampil mengikuti izin lihat di bawah' }] },
  {
    judul: 'Invoice',
    izin: [
      { kode: 'invoice.lihat', label: 'Lihat, cetak, ekspor' },
      { kode: 'invoice.kelola', label: 'Buat, ubah, duplikat' },
      { kode: 'invoice.hapus', label: 'Hapus', ket: 'Masuk tempat sampah' },
    ],
  },
  {
    judul: 'Kuitansi',
    izin: [
      { kode: 'kuitansi.lihat', label: 'Lihat, cetak, ekspor' },
      { kode: 'kuitansi.kelola', label: 'Buat, ubah, catat bayar' },
      { kode: 'kuitansi.hapus', label: 'Hapus', ket: 'Masuk tempat sampah' },
    ],
  },
  {
    judul: 'Tukar voucher',
    izin: [
      { kode: 'voucher.lihat', label: 'Lihat, ekspor' },
      { kode: 'voucher.kelola', label: 'Tambah, ubah' },
      { kode: 'voucher.hapus', label: 'Hapus', ket: 'Masuk tempat sampah' },
    ],
  },
  {
    judul: 'Pengeluaran',
    izin: [
      { kode: 'pengeluaran.lihat', label: 'Lihat, ekspor' },
      { kode: 'pengeluaran.kelola', label: 'Scan struk, tambah, ubah' },
      { kode: 'pengeluaran.hapus', label: 'Hapus', ket: 'Masuk tempat sampah' },
    ],
  },
  {
    judul: 'Pengaturan',
    izin: [
      { kode: 'template.kelola', label: 'Ubah Template Surat', ket: 'Kop, tanda tangan, rekening' },
      { kode: 'pengguna.kelola', label: 'Kelola pengguna', ket: 'Tambah, nonaktifkan, reset password, keamanan login' },
      { kode: 'hak_akses.kelola', label: 'Kelola hak akses', ket: 'Buat dan ubah peran' },
    ],
  },
  {
    judul: 'Riwayat & backup',
    izin: [
      { kode: 'riwayat.lihat', label: 'Lihat riwayat aktivitas' },
      { kode: 'sampah.kelola', label: 'Pulihkan / hapus permanen dari tempat sampah' },
      { kode: 'backup.unduh', label: 'Unduh backup database', ket: 'Berisi seluruh data' },
    ],
  },
]

export const SEMUA_IZIN = GRUP_IZIN.flatMap((g) => g.izin.map((x) => x.kode))
export const labelIzin = (k: Izin) => GRUP_IZIN.flatMap((g) => g.izin.map((x) => ({ ...x, grup: g.judul }))).find((x) => x.kode === k)
