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
  ttd_digital: boolean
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
  ttd_digital: boolean
}
