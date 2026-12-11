// Daftar menu sidebar, dikelompokkan per bagian. Tambah menu baru cukup di sini + route di App.tsx.
export type IkonMenu = 'dashboard' | 'invoice' | 'kuitansi' | 'voucher' | 'template' | 'orang' | 'riwayat'
/** admin: hanya tampil untuk pengguna berperan admin */
export type MenuItem = { path: string; label: string; ikon: IkonMenu; admin?: boolean }
export type GrupMenu = { judul: string; item: MenuItem[] }

export const menu: GrupMenu[] = [
  { judul: 'Utama', item: [{ path: '/dashboard', label: 'Dashboard', ikon: 'dashboard' }] },
  {
    judul: 'Dokumen',
    item: [
      { path: '/invoice', label: 'Invoice', ikon: 'invoice' },
      { path: '/kuitansi', label: 'Kuitansi', ikon: 'kuitansi' },
    ],
  },
  { judul: 'Transaksi', item: [{ path: '/tukar-voucher', label: 'Tukar Voucher', ikon: 'voucher' }] },
  // Kop surat, tanda tangan, stempel, dan data perusahaan yang tercetak di invoice & kuitansi
  {
    judul: 'Pengaturan',
    item: [
      { path: '/template-surat', label: 'Template Surat', ikon: 'template', admin: true },
      { path: '/pengguna', label: 'Pengguna & Akses', ikon: 'orang', admin: true },
      { path: '/riwayat', label: 'Riwayat & Backup', ikon: 'riwayat', admin: true },
    ],
  },
]
