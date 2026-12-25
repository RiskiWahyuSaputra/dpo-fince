// Daftar menu sidebar, dikelompokkan per bagian. Tambah menu baru cukup di sini + route di App.tsx.
import type { Izin } from './lib/izin'

export type IkonMenu = 'dashboard' | 'invoice' | 'kuitansi' | 'voucher' | 'pengeluaran' | 'universal' | 'vacation' | 'template' | 'orang' | 'perisai' | 'riwayat'
/** izin: menu tampil bila pengguna memiliki salah satunya */
export type MenuItem = { path: string; label: string; ikon: IkonMenu; izin: Izin[] }
export type GrupMenu = { judul: string; item: MenuItem[] }

export const menu: GrupMenu[] = [
  { judul: 'Utama', item: [{ path: '/dashboard', label: 'Dashboard', ikon: 'dashboard', izin: ['dashboard.lihat'] }] },
  {
    judul: 'Dokumen',
    item: [
      { path: '/invoice', label: 'Invoice', ikon: 'invoice', izin: ['invoice.lihat'] },
      { path: '/kuitansi', label: 'Kuitansi', ikon: 'kuitansi', izin: ['kuitansi.lihat'] },
    ],
  },
  {
    judul: 'Transaksi',
    item: [
      { path: '/tukar-voucher', label: 'Tukar Voucher', ikon: 'voucher', izin: ['voucher.lihat'] },
      // Foto struk/nota pembelian dibaca AI lalu masuk rekap
      { path: '/pengeluaran', label: 'Pengeluaran Lion', ikon: 'pengeluaran', izin: ['pengeluaran.lihat'] },
      { path: '/pengeluaran-universal', label: 'Pengeluaran Universal', ikon: 'universal', izin: ['pengeluaran.lihat'] },
      { path: '/pengeluaran-vacation', label: 'Pengeluaran Vacation', ikon: 'vacation', izin: ['pengeluaran.lihat'] },
    ],
  },
  {
    judul: 'Pengaturan',
    item: [
      { path: '/template-surat', label: 'Template Surat', ikon: 'template', izin: ['template.kelola'] },
      { path: '/pengguna', label: 'Pengguna', ikon: 'orang', izin: ['pengguna.kelola'] },
      { path: '/hak-akses', label: 'Hak Akses', ikon: 'perisai', izin: ['hak_akses.kelola'] },
      { path: '/riwayat', label: 'Riwayat & Backup', ikon: 'riwayat', izin: ['riwayat.lihat', 'sampah.kelola', 'backup.unduh'] },
    ],
  },
]
