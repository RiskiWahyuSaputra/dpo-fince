export type Pengaturan = Record<string, string>

export type InvoiceItem = { deskripsi: string; jumlah: number; keterangan: string }

export type Invoice = {
  id: number
  nomor_urut: number
  nomor: string
  tanggal: string
  jatuh_tempo: string | null
  sapaan: string
  nama: string
  alamat: string
  lokasi: string
  telepon: string
  ttd_digital: boolean
  angsuran_kali: number | null
  angsuran_mulai: string | null
  total: number
  dibayar: number
  item: InvoiceItem[]
  kuitansi?: { id: number; nomor: string; tanggal: string; jumlah: number }[]
}

export type Kuitansi = {
  id: number
  nomor_urut: number
  nomor: string
  tanggal: string
  nama: string
  jumlah: number
  untuk_pembayaran: string
  catatan: string
  invoice_id: number | null
  nomor_invoice: string | null
  telepon_invoice?: string | null
  ttd_digital: boolean
}

export type TukarVoucher = {
  id: number
  tanggal: string
  nama: string
  bank: string
  no_rekening: string
  jumlah: number
  admin_fee_persen: number
  laba: number
  dibayarkan: number
  catatan: string
}

export type Penukar = { nama: string; bank: string; no_rekening: string; terakhir: string; kali: number }
