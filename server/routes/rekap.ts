import ExcelJS from 'exceljs'
import { Router, type Request } from 'express'
import { z } from 'zod'
import { rows } from '../db.ts'
import { h } from '../lib/http.ts'

export const rekapRouter = Router()

type Penjualan = { id: number; tanggal: string; no_fppk: string; nama: string; kode_drm: string | null; cabang: string | null; paket: string | null; persen: number; nilai_kepemilikan: number }
type Masuk = { id: number; tanggal: string; nama: string; kode_drm: string | null; cabang: string | null; nominal: number; keterangan: string }

const bulanQ = (req: Request) => z.object({ bulan: z.string().regex(/^\d{4}-\d{2}$/, 'format YYYY-MM') }).parse(req.query).bulan

async function ambilRekap(bulan: string) {
  const penjualan = await rows<Penjualan>(
    `SELECT k.id, k.tanggal, k.no_fppk, m.nama, c.kode_drm, c.nama AS cabang, p.kode AS paket, k.persen, k.nilai_kepemilikan
     FROM kemitraan k JOIN mitra m ON m.id = k.mitra_id
     LEFT JOIN cabang c ON c.id = k.cabang_id LEFT JOIN paket p ON p.id = k.paket_id
     WHERE DATE_FORMAT(k.tanggal, '%Y-%m') = ? ORDER BY k.nomor_urut`, [bulan])
  const cashIn = await rows<Masuk>(
    `SELECT ci.id, ci.tanggal, ci.nama, c.kode_drm, c.nama AS cabang, ci.nominal, ci.keterangan
     FROM cash_in ci LEFT JOIN kemitraan k ON k.id = ci.kemitraan_id
     LEFT JOIN cabang c ON c.id = COALESCE(ci.cabang_id, k.cabang_id)
     WHERE DATE_FORMAT(ci.tanggal, '%Y-%m') = ? ORDER BY ci.tanggal, ci.id`, [bulan])

  // Ringkasan per kode DRM
  const perCabang = new Map<string, { kode_drm: string; cabang: string; jumlah: number; persen: number; nilai: number; cash_in: number }>()
  const slot = (kode: string | null, nama: string | null) => {
    const k = kode ?? '–'
    if (!perCabang.has(k)) perCabang.set(k, { kode_drm: k, cabang: nama ?? '', jumlah: 0, persen: 0, nilai: 0, cash_in: 0 })
    return perCabang.get(k)!
  }
  for (const p of penjualan) {
    const s = slot(p.kode_drm, p.cabang)
    s.jumlah++
    s.persen += Number(p.persen)
    s.nilai += Number(p.nilai_kepemilikan)
  }
  for (const c of cashIn) slot(c.kode_drm, c.cabang).cash_in += Number(c.nominal)

  return {
    bulan,
    penjualan,
    cash_in: cashIn,
    total: {
      persen: penjualan.reduce((s, p) => s + Number(p.persen), 0),
      nilai: penjualan.reduce((s, p) => s + Number(p.nilai_kepemilikan), 0),
      cash_in: cashIn.reduce((s, c) => s + Number(c.nominal), 0),
    },
    per_cabang: [...perCabang.values()].sort((a, b) => a.kode_drm.localeCompare(b.kode_drm)),
  }
}

rekapRouter.get('/rekap', h(async (req) => ambilRekap(bulanQ(req))))

rekapRouter.get('/rekap/excel', h(async (req, res) => {
  const r = await ambilRekap(bulanQ(req))
  const wb = new ExcelJS.Workbook()
  const rp = '"Rp"#,##0'
  const tebal = (row: ExcelJS.Row) => { row.font = { bold: true } }

  const ws = wb.addWorksheet('Rekap Penjualan')
  ws.columns = [
    { header: 'NO', width: 5 }, { header: 'TANGGAL', width: 12 }, { header: 'NO FPPK', width: 26 }, { header: 'NAMA', width: 32 },
    { header: 'KODE DRM', width: 11 }, { header: 'PAKET', width: 8 }, { header: 'PERSENTASE', width: 12 }, { header: 'NILAI', width: 18 },
  ]
  tebal(ws.getRow(1))
  r.penjualan.forEach((p, i) => ws.addRow([i + 1, p.tanggal, p.no_fppk, p.nama, p.kode_drm, p.paket, Number(p.persen) / 100, Number(p.nilai_kepemilikan)]))
  tebal(ws.addRow(['', '', '', 'JUMLAH', '', '', r.total.persen / 100, r.total.nilai]))
  ws.getColumn(7).numFmt = '0.##%'
  ws.getColumn(8).numFmt = rp

  const wc = wb.addWorksheet('Rekap Cash In')
  wc.columns = [{ header: 'NO', width: 5 }, { header: 'TANGGAL', width: 12 }, { header: 'NAMA', width: 36 }, { header: 'KODE DRM', width: 11 }, { header: 'KETERANGAN', width: 20 }, { header: 'NOMINAL', width: 18 }]
  tebal(wc.getRow(1))
  r.cash_in.forEach((c, i) => wc.addRow([i + 1, c.tanggal, c.nama, c.kode_drm, c.keterangan, Number(c.nominal)]))
  tebal(wc.addRow(['', '', 'JUMLAH', '', '', r.total.cash_in]))
  wc.getColumn(6).numFmt = rp

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="rekap-${r.bulan}.xlsx"`)
  await wb.xlsx.write(res)
  res.end()
}))
