// Daftar menu sidebar. Tambah menu baru cukup di sini + route di App.tsx.
export type MenuItem = { path: string; label: string } | { grup: string }

export const menu: MenuItem[] = [
  { grup: 'Bizdev' },
  { path: '/kemitraan', label: 'Data Kemitraan' },
  { path: '/cash-in', label: 'Cash In' },
  { path: '/rekap', label: 'Rekap Bulanan' },
  { grup: 'Lainnya' },
  { path: '/surat', label: 'Generate Surat' },
  { grup: 'Pengaturan' },
  { path: '/template', label: 'Template Dokumen' },
  { path: '/master', label: 'Master Data' },
  { path: '/impor', label: 'Impor Excel' },
]
