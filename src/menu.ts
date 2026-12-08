// Daftar menu sidebar. Tambah menu baru cukup di sini + route di App.tsx.
export type MenuItem = { path: string; label: string } | { grup: string }

export const menu: MenuItem[] = [
  { path: '/invoice', label: 'Invoice' },
  { path: '/kuitansi', label: 'Kuitansi' },
  { path: '/pengaturan', label: 'Pengaturan' },
]
