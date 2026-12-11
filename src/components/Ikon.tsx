// Ikon dari Bootstrap Icons (sama dengan template Mazer), mengikuti warna teks
const KELAS = {
  dashboard: 'bi-grid-fill',
  invoice: 'bi-file-earmark-text-fill',
  kuitansi: 'bi-receipt-cutoff',
  pengaturan: 'bi-gear-fill',
  template: 'bi-file-earmark-richtext-fill',
  voucher: 'bi-ticket-perforated-fill',
  laba: 'bi-graph-up-arrow',
  excel: 'bi-file-earmark-spreadsheet',
  pdf: 'bi-file-earmark-pdf',
  unduh: 'bi-download',
  transfer: 'bi-send-fill',
  menu: 'bi-justify',
  tutup: 'bi-x-lg',
  keluar: 'bi-box-arrow-right',
  lihat: 'bi-eye',
  ubah: 'bi-pencil-square',
  hapus: 'bi-trash3',
  matahari: 'bi-sun-fill',
  bulan: 'bi-moon-stars-fill',
  dompet: 'bi-wallet2',
  cek: 'bi-check-circle-fill',
  jam: 'bi-hourglass-split',
  tambah: 'bi-plus-lg',
  panah: 'bi-chevron-right',
  kembali: 'bi-chevron-left',
  bawah: 'bi-chevron-down',
  orang: 'bi-people-fill',
  pengguna: 'bi-person',
  kunci: 'bi-lock',
  sembunyi: 'bi-eye-slash',
  masuk: 'bi-box-arrow-in-right',
  perisai: 'bi-shield-lock',
  peringatan: 'bi-exclamation-triangle-fill',
  whatsapp: 'bi-whatsapp',
  salin: 'bi-copy',
  tersalin: 'bi-clipboard-check',
  cetak: 'bi-printer',
  bayar: 'bi-cash-coin',
  kalender: 'bi-calendar-event',
} as const

export type NamaIkon = keyof typeof KELAS

export default function Ikon({ nama }: { nama: NamaIkon }) {
  return <i className={`ikon bi ${KELAS[nama]}`} aria-hidden="true" />
}
