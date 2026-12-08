// Daftar menu sidebar. Tambah menu baru cukup di sini + route di App.tsx.
export type MenuItem = { path: string; label: string; desc: string }

export const menu: MenuItem[] = [
  { path: '/surat', label: 'Generate Surat', desc: 'Buat surat keuangan siap cetak' },
]
