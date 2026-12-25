// Rekap untuk dashboard: ringkasan setahun (termasuk laba tukar voucher), per bulan, tagihan belum lunas, kuitansi terbaru.
import { Router } from 'express'
import { z } from 'zod'
import { rows } from '../db.ts'
import { h } from '../lib/http.ts'
import { butuh, punya } from './auth.ts'

export const rekapRouter = Router()

// Total per invoice dan uang yang sudah masuk (dibatasi total agar kelebihan bayar tidak menggelembungkan rekap)
const INVOICE_DENGAN_BAYAR = `
  SELECT i.id, i.nomor, i.tanggal, i.sapaan, i.nama, i.lokasi,
         COALESCE(t.total, 0) AS total, LEAST(COALESCE(k.dibayar, 0), COALESCE(t.total, 0)) AS dibayar
  FROM invoice i
  LEFT JOIN (SELECT invoice_id, SUM(jumlah) AS total FROM invoice_item GROUP BY invoice_id) t ON t.invoice_id = i.id
  LEFT JOIN (SELECT invoice_id, SUM(jumlah) AS dibayar FROM kuitansi WHERE invoice_id IS NOT NULL GROUP BY invoice_id) k ON k.invoice_id = i.id`

const angka = (v: unknown) => Number(v ?? 0)

rekapRouter.get('/rekap', butuh('dashboard.lihat'), h(async (req) => {
  const tahunIni = new Date().getFullYear()
  const tahun = z.coerce.number().int().min(2000).max(2100).catch(tahunIni).parse(req.query.tahun ?? tahunIni)

  const invoice = await rows(`SELECT * FROM (${INVOICE_DENGAN_BAYAR}) x WHERE YEAR(x.tanggal) = ?`, [tahun])
  const kuitansiBulan = await rows<{ bulan: number; jumlah: number; total: number; terkait: number }>(
    `SELECT MONTH(tanggal) AS bulan, COUNT(*) AS jumlah, SUM(jumlah) AS total, SUM(invoice_id IS NOT NULL) AS terkait
     FROM kuitansi WHERE YEAR(tanggal) = ? GROUP BY MONTH(tanggal)`, [tahun])
  const voucherBulan = await rows<{ bulan: number; jumlah: number; laba: number; saldo: number; ditransfer: number }>(
    `SELECT MONTH(tanggal) AS bulan, COUNT(*) AS jumlah, SUM(laba) AS laba, SUM(jumlah) AS saldo, SUM(dibayarkan) AS ditransfer
     FROM tukar_voucher WHERE YEAR(tanggal) = ? GROUP BY MONTH(tanggal)`, [tahun])

  // Pengeluaran per bulan per buku (Lion / Universal / Vacation)
  const pengeluaranBulan = await rows<{ bulan: number; buku: string; jumlah: number; total: number; cek: number }>(
    `SELECT MONTH(tanggal) AS bulan, buku, COUNT(*) AS jumlah, SUM(total) AS total, SUM(perlu_cek) AS cek
     FROM pengeluaran WHERE YEAR(tanggal) = ? GROUP BY MONTH(tanggal), buku`, [tahun])
  const pengeluaranKategori = await rows<{ buku: string; kategori: string; jumlah: number; total: number }>(
    `SELECT buku, kategori, COUNT(*) AS jumlah, SUM(total) AS total FROM pengeluaran WHERE YEAR(tanggal) = ?
     GROUP BY buku, kategori ORDER BY SUM(total) DESC`, [tahun])
  const pgJumlah = (filter: (x: { bulan: number; buku: string }) => boolean, k: 'jumlah' | 'total' | 'cek') =>
    pengeluaranBulan.filter(filter).reduce((s, x) => s + angka(x[k]), 0)

  const bulanan = Array.from({ length: 12 }, (_, i) => {
    const inv = invoice.filter((x) => Number(String(x.tanggal).slice(5, 7)) === i + 1)
    const kw = kuitansiBulan.find((x) => angka(x.bulan) === i + 1)
    const vc = voucherBulan.find((x) => angka(x.bulan) === i + 1)
    return {
      bulan: i + 1,
      jumlah_invoice: inv.length,
      tagihan: inv.reduce((s, x) => s + angka(x.total), 0),
      jumlah_kuitansi: angka(kw?.jumlah),
      diterima: angka(kw?.total),
      jumlah_voucher: angka(vc?.jumlah),
      laba_voucher: angka(vc?.laba),
      jumlah_pengeluaran: pgJumlah((x) => angka(x.bulan) === i + 1, 'jumlah'),
      pengeluaran: pgJumlah((x) => angka(x.bulan) === i + 1, 'total'),
      pengeluaran_lion: pgJumlah((x) => angka(x.bulan) === i + 1 && x.buku === 'lion', 'total'),
      pengeluaran_universal: pgJumlah((x) => angka(x.bulan) === i + 1 && x.buku === 'universal', 'total'),
      pengeluaran_vacation: pgJumlah((x) => angka(x.bulan) === i + 1 && x.buku === 'vacation', 'total'),
    }
  })

  const tagihan = invoice.reduce((s, x) => s + angka(x.total), 0)
  const dibayar = invoice.reduce((s, x) => s + angka(x.dibayar), 0)
  const lunas = invoice.filter((x) => angka(x.total) > 0 && angka(x.dibayar) >= angka(x.total)).length

  const belumLunas = await rows(
    `SELECT *, total - dibayar AS sisa FROM (${INVOICE_DENGAN_BAYAR}) x WHERE total > dibayar ORDER BY tanggal, id LIMIT 8`)
  const kuitansiTerbaru = await rows(
    `SELECT id, nomor, tanggal, nama, jumlah, untuk_pembayaran FROM kuitansi ORDER BY tanggal DESC, nomor_urut DESC LIMIT 6`)
  const voucherTerbaru = await rows(
    `SELECT id, tanggal, nama, bank, jumlah, admin_fee_persen, laba FROM tukar_voucher ORDER BY tanggal DESC, id DESC LIMIT 6`)
  const pengeluaranTerbaru = await rows<{ id: number; buku: string; tanggal: string; toko: string; kategori: string; total: number; perlu_cek: number }>(
    `SELECT id, buku, tanggal, toko, kategori, total, perlu_cek FROM pengeluaran ORDER BY tanggal DESC, id DESC LIMIT 6`)
  const tahunAda = await rows<{ tahun: number }>(
    `SELECT DISTINCT YEAR(tanggal) AS tahun FROM invoice UNION SELECT DISTINCT YEAR(tanggal) FROM kuitansi UNION SELECT DISTINCT YEAR(tanggal) FROM tukar_voucher UNION SELECT DISTINCT YEAR(tanggal) FROM pengeluaran`)

  const hasil = {
    tahun,
    tahun_tersedia: [...new Set([tahunIni, tahun, ...tahunAda.map((x) => angka(x.tahun))])].sort((a, b) => b - a),
    ringkasan: {
      jumlah_invoice: invoice.length,
      tagihan,
      dibayar,
      sisa: tagihan - dibayar,
      lunas,
      belum_lunas: invoice.length - lunas,
      jumlah_kuitansi: kuitansiBulan.reduce((s, x) => s + angka(x.jumlah), 0),
      diterima: kuitansiBulan.reduce((s, x) => s + angka(x.total), 0),
      jumlah_voucher: voucherBulan.reduce((s, x) => s + angka(x.jumlah), 0),
      laba_voucher: voucherBulan.reduce((s, x) => s + angka(x.laba), 0),
      saldo_voucher: voucherBulan.reduce((s, x) => s + angka(x.saldo), 0),
      ditransfer_voucher: voucherBulan.reduce((s, x) => s + angka(x.ditransfer), 0),
      jumlah_pengeluaran: pgJumlah(() => true, 'jumlah'),
      pengeluaran: pgJumlah(() => true, 'total'),
      pengeluaran_perlu_cek: pgJumlah(() => true, 'cek'),
      jumlah_pengeluaran_lion: pgJumlah((x) => x.buku === 'lion', 'jumlah'),
      pengeluaran_lion: pgJumlah((x) => x.buku === 'lion', 'total'),
      jumlah_pengeluaran_universal: pgJumlah((x) => x.buku === 'universal', 'jumlah'),
      pengeluaran_universal: pgJumlah((x) => x.buku === 'universal', 'total'),
      jumlah_pengeluaran_vacation: pgJumlah((x) => x.buku === 'vacation', 'jumlah'),
      pengeluaran_vacation: pgJumlah((x) => x.buku === 'vacation', 'total'),
      perlu_cek_lion: pgJumlah((x) => x.buku === 'lion', 'cek'),
      perlu_cek_universal: pgJumlah((x) => x.buku === 'universal', 'cek'),
      kuitansi_lepas: kuitansiBulan.reduce((s, x) => s + angka(x.jumlah) - angka(x.terkait), 0),
    },
    bulanan,
    belum_lunas: belumLunas.map((x) => ({ ...x, total: angka(x.total), dibayar: angka(x.dibayar), sisa: angka(x.sisa) })),
    kuitansi_terbaru: kuitansiTerbaru.map((x) => ({ ...x, jumlah: angka(x.jumlah) })),
    pengeluaran_kategori: pengeluaranKategori.map((x) => ({ buku: x.buku, kategori: x.kategori, jumlah: angka(x.jumlah), total: angka(x.total) })),
    pengeluaran_terbaru: pengeluaranTerbaru.map((x) => ({ ...x, total: angka(x.total), perlu_cek: Boolean(x.perlu_cek) })),
    voucher_terbaru: voucherTerbaru.map((x) => ({ ...x, jumlah: angka(x.jumlah), laba: angka(x.laba), admin_fee_persen: angka(x.admin_fee_persen) })),
  }
  // Bagian yang tidak boleh dilihat pengguna ini dikosongkan di server (bukan hanya disembunyikan di tampilan)
  const r = hasil.ringkasan
  if (!punya(req, 'invoice.lihat')) {
    Object.assign(r, { jumlah_invoice: 0, tagihan: 0, dibayar: 0, sisa: 0, lunas: 0, belum_lunas: 0 })
    hasil.belum_lunas = []
    hasil.bulanan.forEach((b) => Object.assign(b, { jumlah_invoice: 0, tagihan: 0 }))
  }
  if (!punya(req, 'kuitansi.lihat')) {
    Object.assign(r, { jumlah_kuitansi: 0, diterima: 0, kuitansi_lepas: 0 })
    hasil.kuitansi_terbaru = []
    hasil.bulanan.forEach((b) => Object.assign(b, { jumlah_kuitansi: 0, diterima: 0 }))
  }
  if (!punya(req, 'voucher.lihat')) {
    Object.assign(r, { jumlah_voucher: 0, laba_voucher: 0, saldo_voucher: 0, ditransfer_voucher: 0 })
    hasil.voucher_terbaru = []
    hasil.bulanan.forEach((b) => Object.assign(b, { jumlah_voucher: 0, laba_voucher: 0 }))
  }
  if (!punya(req, 'pengeluaran.lihat')) {
    Object.assign(r, { jumlah_pengeluaran: 0, pengeluaran: 0, pengeluaran_perlu_cek: 0,
      jumlah_pengeluaran_lion: 0, pengeluaran_lion: 0, jumlah_pengeluaran_universal: 0, pengeluaran_universal: 0, perlu_cek_lion: 0, perlu_cek_universal: 0,
      jumlah_pengeluaran_vacation: 0, pengeluaran_vacation: 0 })
    hasil.pengeluaran_kategori = []
    hasil.pengeluaran_terbaru = []
    hasil.bulanan.forEach((b) => Object.assign(b, { jumlah_pengeluaran: 0, pengeluaran: 0, pengeluaran_lion: 0, pengeluaran_universal: 0 }))
  }
  return hasil
}))
