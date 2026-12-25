// Ekspor Excel/PDF untuk invoice, kuitansi, dan tukar voucher:
// GET /api/:menu/ekspor/:format?bulan=2026-12  atau  ?tahun=2026 (setahun dirinci per bulan)
import { Router } from 'express'
import { one, rows } from '../db.ts'
import {
  buatExcel, buatPdf, jumlahkan, labelPeriode, periodeDariQuery, persen, rupiah, wherePeriode,
  type Laporan, type Periode,
} from '../lib/ekspor.ts'
import { h, HttpError } from '../lib/http.ts'
import type { Izin } from '../lib/izin.ts'
import { punya } from './auth.ts'

export const eksporRouter = Router()

// ---------- Invoice ----------
type BarisInvoice = {
  tanggal: string; nomor: string; sapaan: string; nama: string; lokasi: string; deskripsi: string
  total: number; dibayar: number; angsuran_kali: number | null
}
const statusInvoice = (x: BarisInvoice) => {
  const s = Number(x.dibayar) >= Number(x.total) && Number(x.total) > 0 ? 'Lunas' : Number(x.dibayar) > 0 ? 'Dibayar sebagian' : 'Belum dibayar'
  return x.angsuran_kali ? `${s} (kasbon ${x.angsuran_kali}x)` : s
}
const lapInvoice: Laporan<BarisInvoice> = {
  judul: 'Rekap Invoice', satuan: 'invoice',
  kolom: [
    { judul: 'Nomor', tipe: 'teks', nilai: (r) => r.nomor, excel: 22, pdf: 112 },
    { judul: 'Tanggal', tipe: 'tanggal', nilai: (r) => r.tanggal, excel: 12, pdf: 86 },
    { judul: 'Kepada', tipe: 'teks', nilai: (r) => `${r.sapaan ? `${r.sapaan} ` : ''}${r.nama}`, sub: (r) => r.deskripsi ?? '', excel: 40, pdf: 0 },
    { judul: 'Lokasi', tipe: 'teks', nilai: (r) => r.lokasi, excel: 14, pdf: 66 },
    { judul: 'Total', tipe: 'uang', nilai: (r) => Number(r.total), total: true, excel: 16, pdf: 82 },
    { judul: 'Dibayar', tipe: 'uang', nilai: (r) => Number(r.dibayar), total: true, excel: 16, pdf: 82 },
    { judul: 'Sisa', tipe: 'uang', nilai: (r) => Number(r.total) - Number(r.dibayar), total: true, excel: 16, pdf: 82 },
    { judul: 'Status', tipe: 'teks', nilai: statusInvoice, excel: 26, pdf: 92 },
  ],
  kotak: (d) => [
    { label: 'Invoice', nilai: String(d.length) },
    { label: 'Total tagihan', nilai: rupiah(jumlahkan(d, (r) => r.total)) },
    { label: 'Sudah dibayar', nilai: rupiah(jumlahkan(d, (r) => r.dibayar)), sorot: true },
    { label: 'Sisa tagihan', nilai: rupiah(jumlahkan(d, (r) => r.total - r.dibayar)) },
  ],
  catatan: (d) => {
    const kasbon = d.filter((r) => r.angsuran_kali).length
    return kasbon ? [`${kasbon} invoice kasbon (dibayar dengan angsuran). "Dibayar" adalah jumlah semua kuitansi yang terkait, paling banyak sebesar total.`] : []
  },
}
const dataInvoice = (p: Periode) => {
  const w = wherePeriode('i.tanggal', p)
  return rows<BarisInvoice>(
    `SELECT i.tanggal, i.nomor, i.sapaan, i.nama, i.lokasi, i.angsuran_kali, COALESCE(t.total, 0) AS total,
            LEAST(COALESCE(k.dibayar, 0), COALESCE(t.total, 0)) AS dibayar, t.deskripsi
     FROM invoice i
     LEFT JOIN (SELECT invoice_id, SUM(jumlah) AS total, GROUP_CONCAT(deskripsi ORDER BY urutan SEPARATOR '; ') AS deskripsi
                FROM invoice_item GROUP BY invoice_id) t ON t.invoice_id = i.id
     LEFT JOIN (SELECT invoice_id, SUM(jumlah) AS dibayar FROM kuitansi WHERE invoice_id IS NOT NULL GROUP BY invoice_id) k ON k.invoice_id = i.id
     WHERE ${w.sql} ORDER BY i.tanggal, i.nomor_urut`, w.params)
}

// ---------- Kuitansi ----------
type BarisKuitansi = { tanggal: string; nomor: string; nama: string; jumlah: number; untuk_pembayaran: string; catatan: string; nomor_invoice: string | null }
const lapKuitansi: Laporan<BarisKuitansi> = {
  judul: 'Rekap Kuitansi', satuan: 'kuitansi',
  kolom: [
    { judul: 'Nomor', tipe: 'teks', nilai: (r) => r.nomor, excel: 22, pdf: 112 },
    { judul: 'Tanggal', tipe: 'tanggal', nilai: (r) => r.tanggal, excel: 12, pdf: 86 },
    { judul: 'Diterima dari', tipe: 'teks', nilai: (r) => r.nama, excel: 26, pdf: 150 },
    { judul: 'Untuk pembayaran', tipe: 'teks', nilai: (r) => r.untuk_pembayaran, sub: (r) => r.catatan, excel: 44, pdf: 0 },
    { judul: 'Invoice', tipe: 'teks', nilai: (r) => r.nomor_invoice ?? '-', excel: 22, pdf: 112 },
    { judul: 'Jumlah', tipe: 'uang', nilai: (r) => Number(r.jumlah), total: true, excel: 16, pdf: 90 },
  ],
  kotak: (d) => [
    { label: 'Kuitansi', nilai: String(d.length) },
    { label: 'Uang diterima', nilai: rupiah(jumlahkan(d, (r) => r.jumlah)), sorot: true },
    { label: 'Terkait invoice', nilai: `${d.filter((r) => r.nomor_invoice).length} kuitansi` },
  ],
}
const dataKuitansi = (p: Periode) => {
  const w = wherePeriode('k.tanggal', p)
  return rows<BarisKuitansi>(
    `SELECT k.tanggal, k.nomor, k.nama, k.jumlah, k.untuk_pembayaran, k.catatan, i.nomor AS nomor_invoice
     FROM kuitansi k LEFT JOIN invoice i ON i.id = k.invoice_id
     WHERE ${w.sql} ORDER BY k.tanggal, k.nomor_urut`, w.params)
}

// ---------- Tukar voucher ----------
type BarisVoucher = {
  tanggal: string; nama: string; bank: string; no_rekening: string
  jumlah: number; admin_fee_persen: number; laba: number; dibayarkan: number; catatan: string
}
const lapVoucher: Laporan<BarisVoucher> = {
  judul: 'Rekap Tukar Saldo Voucher', satuan: 'transaksi',
  kolom: [
    { judul: 'Tanggal', tipe: 'tanggal', nilai: (r) => r.tanggal, excel: 12, pdf: 92 },
    { judul: 'Nama', tipe: 'teks', nilai: (r) => r.nama, sub: (r) => r.catatan, excel: 30, pdf: 0 },
    { judul: 'Bank / E-wallet', tipe: 'teks', nilai: (r) => r.bank, excel: 22, pdf: 110 },
    { judul: 'No. Rekening / HP', tipe: 'teks', nilai: (r) => r.no_rekening, excel: 18, pdf: 90 },
    { judul: 'Saldo Voucher', tipe: 'uang', nilai: (r) => Number(r.jumlah), total: true, excel: 16, pdf: 86 },
    { judul: 'Admin Fee', tipe: 'persen', nilai: (r) => Number(r.admin_fee_persen), excel: 10, pdf: 54 },
    { judul: 'Laba', tipe: 'uang', nilai: (r) => Number(r.laba), total: true, excel: 14, pdf: 76 },
    { judul: 'Ditransfer', tipe: 'uang', nilai: (r) => Number(r.dibayarkan), total: true, excel: 16, pdf: 86 },
  ],
  kotak: (d) => [
    { label: 'Transaksi', nilai: String(d.length) },
    { label: 'Saldo voucher', nilai: rupiah(jumlahkan(d, (r) => r.jumlah)) },
    { label: 'Ditransfer', nilai: rupiah(jumlahkan(d, (r) => r.dibayarkan)) },
    { label: 'Total laba admin fee', nilai: rupiah(jumlahkan(d, (r) => r.laba)), sorot: true },
  ],
  catatan: (d) => {
    const peta = new Map<number, { n: number; laba: number }>()
    for (const r of d) {
      const f = Number(r.admin_fee_persen), v = peta.get(f) ?? { n: 0, laba: 0 }
      peta.set(f, { n: v.n + 1, laba: v.laba + Number(r.laba) })
    }
    const isi = [...peta.entries()].sort((a, b) => a[0] - b[0]).map(([f, v]) => `${persen(f)} · ${v.n} transaksi · ${rupiah(v.laba)}`)
    return isi.length ? [`Laba per admin fee:  ${isi.join('   |   ')}`] : []
  },
}
const dataVoucher = (p: Periode) => {
  const w = wherePeriode('tanggal', p)
  return rows<BarisVoucher>(`SELECT * FROM tukar_voucher WHERE ${w.sql} ORDER BY tanggal, id`, w.params)
}

// ---------- Pengeluaran ----------
type BarisPengeluaran = {
  tanggal: string; toko: string; kategori: string; metode_bayar: string; item: string
  diskon: number; pajak: number; total: number; catatan: string; perlu_cek: number
}
const daftarBarang = (r: BarisPengeluaran) => {
  try {
    const it = JSON.parse(r.item) as { nama: string }[]
    return it.map((x) => x.nama).join('; ')
  } catch { return '' }
}
const lapPengeluaran: Laporan<BarisPengeluaran> = {
  judul: 'Rekap Pengeluaran', satuan: 'struk',
  kolom: [
    { judul: 'Tanggal', tipe: 'tanggal', nilai: (r) => r.tanggal, excel: 12, pdf: 86 },
    { judul: 'Penerima', tipe: 'teks', nilai: (r) => r.toko, sub: (r) => [daftarBarang(r), r.catatan].filter(Boolean).join(' · '), excel: 44, pdf: 0 },
    { judul: 'Kategori', tipe: 'teks', nilai: (r) => r.kategori, excel: 22, pdf: 120 },
    { judul: 'Bayar', tipe: 'teks', nilai: (r) => r.metode_bayar || '-', excel: 12, pdf: 66 },
    { judul: 'Total', tipe: 'uang', nilai: (r) => Number(r.total), total: true, excel: 16, pdf: 90 },
  ],
  kotak: (d) => {
    const per = new Map<string, number>()
    for (const r of d) per.set(r.kategori, (per.get(r.kategori) ?? 0) + Number(r.total))
    const atas = [...per.entries()].sort((a, b) => b[1] - a[1])[0]
    return [
      { label: 'Struk', nilai: String(d.length) },
      { label: 'Total pengeluaran', nilai: rupiah(jumlahkan(d, (r) => r.total)), sorot: true },
      { label: 'Terbesar', nilai: atas ? `${atas[0]} · ${rupiah(atas[1])}` : '-' },
    ]
  },
  catatan: (d) => {
    const per = new Map<string, { n: number; total: number }>()
    for (const r of d) {
      const v = per.get(r.kategori) ?? { n: 0, total: 0 }
      per.set(r.kategori, { n: v.n + 1, total: v.total + Number(r.total) })
    }
    const isi = [...per.entries()].sort((a, b) => b[1].total - a[1].total).map(([k, v]) => `${k} · ${v.n} struk · ${rupiah(v.total)}`)
    const cek = d.filter((r) => Number(r.perlu_cek)).length
    return [
      ...(isi.length ? [`Per kategori:  ${isi.join('   |   ')}`] : []),
      ...(cek ? [`${cek} struk hasil baca AI belum dicek.`] : []),
    ]
  },
}
/** Vacation: kolom "Kebutuhan" (disimpan di kolom toko), satuan catatan, tanpa status baca AI */
const lapVacation: Laporan<BarisPengeluaran> = {
  ...lapPengeluaran,
  judul: 'Rekap Pengeluaran Vacation', satuan: 'catatan',
  kolom: lapPengeluaran.kolom.map((k) => (k.judul === 'Penerima' ? { ...k, judul: 'Kebutuhan', sub: (r: BarisPengeluaran) => r.catatan } : k)),
  kotak: (d) => lapPengeluaran.kotak!(d).map((x) => (x.label === 'Struk' ? { ...x, label: 'Catatan' } : x)),
  catatan: (d) => lapPengeluaran.catatan!(d).filter((x) => !x.includes('belum dicek')).map((x) => x.replaceAll(' struk ', ' catatan ')),
}
const dataPengeluaran = (buku: 'lion' | 'universal' | 'vacation') => (p: Periode) => {
  const w = wherePeriode('tanggal', p)
  return rows<BarisPengeluaran>(
    `SELECT tanggal, toko, kategori, metode_bayar, item, diskon, pajak, total, catatan, perlu_cek
     FROM pengeluaran WHERE buku = ? AND ${w.sql} ORDER BY tanggal, id`, [buku, ...w.params])
}

// ---------- Endpoint ----------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MENU: Record<string, { lap: Laporan<any>; data: (p: Periode) => Promise<{ tanggal: string }[]>; nama: string }> = {
  invoice: { lap: lapInvoice, data: dataInvoice, nama: 'Rekap Invoice' },
  kuitansi: { lap: lapKuitansi, data: dataKuitansi, nama: 'Rekap Kuitansi' },
  'tukar-voucher': { lap: lapVoucher, data: dataVoucher, nama: 'Rekap Tukar Voucher' },
  pengeluaran: { lap: { ...lapPengeluaran, judul: 'Rekap Pengeluaran Lion' }, data: dataPengeluaran('lion'), nama: 'Rekap Pengeluaran Lion' },
  'pengeluaran-universal': { lap: { ...lapPengeluaran, judul: 'Rekap Pengeluaran Universal' }, data: dataPengeluaran('universal'), nama: 'Rekap Pengeluaran Universal' },
  'pengeluaran-vacation': { lap: lapVacation, data: dataPengeluaran('vacation'), nama: 'Rekap Pengeluaran Vacation' },
}
const FORMAT = {
  excel: { buat: buatExcel, ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  pdf: { buat: buatPdf, ext: 'pdf', mime: 'application/pdf' },
} as const

eksporRouter.get('/:menu/ekspor/:format', h(async (req, res) => {
  const menu = MENU[String(req.params.menu)]
  const fmt = FORMAT[req.params.format as keyof typeof FORMAT]
  if (!menu || !fmt) throw new HttpError(404, 'Ekspor tidak dikenal')
  const izin: Record<string, Izin> = { invoice: 'invoice.lihat', kuitansi: 'kuitansi.lihat', 'tukar-voucher': 'voucher.lihat', pengeluaran: 'pengeluaran.lihat', 'pengeluaran-universal': 'pengeluaran.lihat', 'pengeluaran-vacation': 'pengeluaran.lihat' }
  if (!punya(req, izin[String(req.params.menu)])) throw new HttpError(403, 'Anda tidak memiliki hak akses untuk ini.')
  const periode = periodeDariQuery(req.query)
  if (!periode) throw new HttpError(400, 'Pilih bulan atau tahun yang akan diekspor')

  const data = await menu.data(periode)
  const perusahaan = (await one<{ nilai: string }>(`SELECT nilai FROM pengaturan WHERE kunci = 'perusahaan_nama'`))?.nilai ?? ''
  const isi = await fmt.buat(menu.lap, data, periode, perusahaan)
  const nama = `${menu.nama} - ${labelPeriode(periode)}.${fmt.ext}`
  res.setHeader('Content-Type', fmt.mime)
  res.setHeader('Content-Disposition', `attachment; filename="${nama}"; filename*=UTF-8''${encodeURIComponent(nama)}`)
  res.send(isi)
}))
