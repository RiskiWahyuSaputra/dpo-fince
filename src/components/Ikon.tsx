import type { IkonMenu } from '../menu'

// Ikon garis sederhana, 20 px, mengikuti warna teks
const JALUR: Record<IkonMenu | 'menu' | 'tutup' | 'keluar', string> = {
  // lembar tagihan dengan baris dan total
  invoice: 'M6 3h9l3 3v15H6z M15 3v3h3 M9 10h6 M9 13.5h6 M9 17h3.5',
  // struk dengan tepi bawah bergerigi
  kuitansi: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z M9 8h6 M9 11.5h6 M9 15h4',
  // dua penggeser
  pengaturan: 'M4 7h9 M17 7h3 M15 5v4 M4 17h3 M11 17h9 M9 15v4',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  tutup: 'M6 6l12 12 M18 6L6 18',
  keluar: 'M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h10',
}

export default function Ikon({ nama }: { nama: keyof typeof JALUR }) {
  return (
    <svg className="ikon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={JALUR[nama]} />
    </svg>
  )
}
