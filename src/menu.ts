// Daftar menu sidebar. Tambah menu baru cukup di sini + route di App.tsx.
export type MenuItem = { path: string; label: string } | { grup: string }

export const menu: MenuItem[] = [
  { path: '/kemitraan', label: 'Data Kemitraan' },
  { path: '/cash-in', label: 'Cash In' },
  { path: '/rekap', label: 'Rekap Bulanan' },
  { path: '/pengaturan', label: 'Pengaturan' },
]
