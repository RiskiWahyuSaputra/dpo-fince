// Daftar menu sidebar. Tambah menu baru cukup di sini + route di App.tsx.
export type IkonMenu = 'dashboard' | 'invoice' | 'kuitansi' | 'pengaturan'
export type MenuItem = { path: string; label: string; ikon: IkonMenu }

export const menu: MenuItem[] = [
  { path: '/dashboard', label: 'Dashboard', ikon: 'dashboard' },
  { path: '/invoice', label: 'Invoice', ikon: 'invoice' },
  { path: '/kuitansi', label: 'Kuitansi', ikon: 'kuitansi' },
  { path: '/pengaturan', label: 'Pengaturan', ikon: 'pengaturan' },
]
