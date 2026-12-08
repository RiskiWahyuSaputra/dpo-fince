import ExcelJS from 'exceljs'
import { Router } from 'express'
import multer from 'multer'
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { pool } from '../db.ts'
import { angka, isoTanggal, nilaiSel, nomorBulan, tanggalDariNomor, teks } from '../lib/excel.ts'
import { h, HttpError } from '../lib/http.ts'
import { urutDariNomor } from '../lib/nomor.ts'

export const imporRouter = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } })

type BarisImpor = {
  baris: number
  tanggal: string
  no_fppk: string
  no_mou: string
  no_pemberitahuan: string
  nomor_urut: number
  paket: string
  persen: number
  nilai_kepemilikan: number
  biaya_sewa_ruko: number | null
  biaya_renovasi: number | null
  kode_drm: string
  cabang: string
  link_fppk: string
  link_mou: string
  mitra: Record<string, string>
}

type Catatan = { baris: number; pesan: string }

const KOLOM: Record<string, string> = {
  TANGGAL: 'tanggal', 'NO FPPK': 'no_fppk', 'NO MOU': 'no_mou', 'NAMA MITRA': 'nama', 'PAKET KEMITRAAN': 'paket',
  NIK: 'nik', ALAMAT: 'alamat', 'RT/RW': 'rt_rw', DESA: 'desa', KECAMATAN: 'kecamatan', 'KAB/KOTA': 'kab_kota',
  PROVINSI: 'provinsi', PEKERJAAN: 'pekerjaan', 'PERSEN KEPEMILIKAN': 'persen', 'NILAI KEPEMILIKAN': 'nilai',
  'BIAYA SEWA RUKO': 'sewa', 'BIAYA RENOVASI': 'renovasi', NOREK: 'norek', BANK: 'bank', 'ATAS NAMA': 'atas_nama',
  CABANG: 'cabang', 'KODE DRM': 'kode_drm', 'LINK FPPK': 'link_fppk', 'LINK MOU': 'link_mou',
  'NO SURAT PEMBERITAHUAN': 'no_pemberitahuan', TTL: 'ttl',
}

/** Baca sheet DATA (satu baris = satu kemitraan). Kolom dicari dari judulnya, bukan posisinya. */
function bacaData(ws: ExcelJS.Worksheet) {
  const posisi: Record<string, number> = {}
  ws.getRow(1).eachCell({ includeEmpty: false }, (c, col) => {
    const kunci = KOLOM[teks(nilaiSel(c)).toUpperCase()]
    if (kunci && !(kunci in posisi)) posisi[kunci] = col // NIK muncul dua kali: pakai yang pertama
  })
  // Kolom TTL di spreadsheet tidak berjudul (judul "TTL" lain ada di blok kanan yang kosong);
  // letaknya tepat setelah NIK, jadi kolom itu yang dipakai bila judulnya bukan kolom yang dikenal
  if (posisi.nik && !KOLOM[teks(nilaiSel(ws.getRow(1).getCell(posisi.nik + 1))).toUpperCase()]) posisi.ttl = posisi.nik + 1
  for (const wajib of ['no_fppk', 'nama']) {
    if (!posisi[wajib]) throw new HttpError(400, `Kolom "${wajib === 'nama' ? 'NAMA MITRA' : 'NO FPPK'}" tidak ditemukan di sheet ${ws.name}`)
  }

  const hasil: BarisImpor[] = []
  const lewati: Catatan[] = []
  const maks = Math.min(ws.actualRowCount + 50, ws.rowCount)
  for (let r = 2; r <= maks; r++) {
    const row = ws.getRow(r)
    const ambil = (k: string) => (posisi[k] ? nilaiSel(row.getCell(posisi[k])) : null)
    const t = (k: string) => teks(ambil(k))
    const noFppk = t('no_fppk')
    const nama = t('nama')
    if (!noFppk && !nama) continue
    if (!noFppk || !nama) { lewati.push({ baris: r, pesan: 'No FPPK atau nama mitra kosong' }); continue }
    const urut = urutDariNomor(noFppk)
    if (!urut) { lewati.push({ baris: r, pesan: `Nomor FPPK "${noFppk}" tidak diawali angka` }); continue }
    const tanggal = isoTanggal(ambil('tanggal')) ?? tanggalDariNomor(noFppk)
    if (!tanggal) { lewati.push({ baris: r, pesan: 'Tanggal kosong dan tidak bisa dibaca dari nomor' }); continue }

    let persen = angka(ambil('persen')) ?? 0
    if (persen <= 1) persen = persen * 100 // di spreadsheet disimpan sebagai pecahan (0,1 = 10%)
    hasil.push({
      baris: r,
      tanggal,
      no_fppk: noFppk,
      no_mou: t('no_mou') || noFppk.replace(/\/F+P+K\//, '/MOU/'),
      no_pemberitahuan: t('no_pemberitahuan'),
      nomor_urut: urut,
      paket: t('paket').toUpperCase(),
      persen: Math.round(persen * 100) / 100,
      nilai_kepemilikan: Math.round(angka(ambil('nilai')) ?? 0),
      biaya_sewa_ruko: angka(ambil('sewa')),
      biaya_renovasi: angka(ambil('renovasi')),
      kode_drm: t('kode_drm').toUpperCase(),
      cabang: t('cabang'),
      link_fppk: t('link_fppk'),
      link_mou: t('link_mou'),
      mitra: {
        nama, nik: t('nik').replace(/\D/g, ''), ttl: t('ttl'), alamat: t('alamat'), rt_rw: t('rt_rw'), desa: t('desa'),
        kecamatan: t('kecamatan'), kab_kota: t('kab_kota'), provinsi: t('provinsi'), pekerjaan: t('pekerjaan'),
        norek: t('norek'), bank: t('bank'), atas_nama: t('atas_nama'),
      },
    })
  }
  return { hasil, lewati }
}

type CashInImpor = { baris: number; nama: string; kode_drm: string; nominal: number }

/** Bagian REKAP CASH IN di sheet rekap: judul BULAN di atas, kolom NAMA / KODE DRM / NOMINAL */
function bacaCashIn(ws: ExcelJS.Worksheet) {
  let kolNama = 0, kolKode = 0, kolNominal = 0, barisJudul = 0, bulan: number | null = null
  for (let r = 1; r <= 10 && !barisJudul; r++) {
    const row = ws.getRow(r)
    row.eachCell((c, col) => {
      const v = teks(nilaiSel(c)).toUpperCase()
      if (v === 'NOMINAL') { kolNominal = col; barisJudul = r }
    })
  }
  if (!kolNominal) return null
  const judul = ws.getRow(barisJudul)
  for (let col = kolNominal - 1; col > 0; col--) {
    const v = teks(nilaiSel(judul.getCell(col))).toUpperCase()
    if (v === 'KODE DRM' && !kolKode) kolKode = col
    if (v === 'NAMA' && !kolNama) kolNama = col
  }
  // nama bulan ada di baris "BULAN" di atas tabel, di kolom yang sama dengan NAMA
  for (let r = 1; r < barisJudul; r++) {
    bulan ??= nomorBulan(teks(nilaiSel(ws.getRow(r).getCell(kolNama))))
  }
  const data: CashInImpor[] = []
  for (let r = barisJudul + 1; r <= ws.actualRowCount + 5; r++) {
    const row = ws.getRow(r)
    const nama = teks(nilaiSel(row.getCell(kolNama)))
    const nominal = angka(nilaiSel(row.getCell(kolNominal)))
    if (nama && nominal) data.push({ baris: r, nama, kode_drm: teks(nilaiSel(row.getCell(kolKode))).toUpperCase(), nominal: Math.round(nominal) })
  }
  return { bulan, data }
}

async function idCabang(conn: PoolConnection, kode: string, nama: string, cache: Map<string, number>) {
  if (!kode) return null
  if (cache.has(kode)) return cache.get(kode)!
  const [ada] = await conn.query<RowDataPacket[]>('SELECT id FROM cabang WHERE kode_drm = ?', [kode])
  let id: number
  if (ada.length) id = ada[0].id
  else {
    const [r] = await conn.query<ResultSetHeader>('INSERT INTO cabang (kode_drm, nama) VALUES (?, ?)', [kode, nama || kode])
    id = r.insertId
  }
  cache.set(kode, id)
  return id
}

async function idPaket(conn: PoolConnection, kode: string, cache: Map<string, { id: number; sewa: number; renov: number }>) {
  if (!kode) return null
  if (!cache.has(kode)) {
    const [ada] = await conn.query<RowDataPacket[]>('SELECT * FROM paket WHERE kode = ?', [kode])
    if (ada.length) cache.set(kode, { id: ada[0].id, sewa: ada[0].biaya_sewa_ruko, renov: ada[0].biaya_renovasi })
    else {
      const [r] = await conn.query<ResultSetHeader>('INSERT INTO paket (kode) VALUES (?)', [kode])
      cache.set(kode, { id: r.insertId, sewa: 0, renov: 0 })
    }
  }
  return cache.get(kode)!
}

async function lengkapiMitra(conn: PoolConnection, id: number, m: Record<string, string>) {
  const isi = Object.keys(m).filter((k) => m[k])
  if (isi.length) await conn.query(`UPDATE mitra SET ${isi.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...isi.map((k) => m[k]), id])
}

/** Mitra dengan NIK sama digabung; kolom kosong tidak menimpa data yang sudah ada */
async function idMitra(conn: PoolConnection, m: Record<string, string>) {
  const kolom = Object.keys(m)
  if (m.nik) {
    const [ada] = await conn.query<RowDataPacket[]>('SELECT * FROM mitra WHERE nik = ?', [m.nik])
    if (ada.length) {
      await lengkapiMitra(conn, ada[0].id, m)
      return { id: ada[0].id as number, baru: false }
    }
  }
  const [r] = await conn.query<ResultSetHeader>(`INSERT INTO mitra (${kolom.join(', ')}) VALUES (${kolom.map(() => '?').join(', ')})`,
    kolom.map((k) => (k === 'nik' ? m.nik || null : m[k])))
  return { id: r.insertId, baru: true }
}

imporRouter.post('/impor', upload.single('file'), h(async (req) => {
  if (!req.file) throw new HttpError(400, 'Pilih file Excel (.xlsx) dulu.')
  const simpan = req.body.simpan === '1'
  const tahunCashIn = Number(req.body.tahun) || new Date().getFullYear()

  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(req.file.buffer as unknown as ArrayBuffer)
  } catch {
    throw new HttpError(400, 'File tidak bisa dibaca. Pastikan formatnya .xlsx.')
  }
  const sheetData = wb.worksheets.find((w) => w.name.trim().toUpperCase() === 'DATA')
  if (!sheetData) throw new HttpError(400, `Sheet "DATA" tidak ditemukan. Sheet yang ada: ${wb.worksheets.map((w) => w.name).join(', ')}`)
  const { hasil, lewati } = bacaData(sheetData)
  const sheetRekap = wb.worksheets.find((w) => /CASH IN/i.test(w.name))
  const cashIn = sheetRekap ? bacaCashIn(sheetRekap) : null

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const cabangCache = new Map<string, number>()
    const paketCache = new Map<string, { id: number; sewa: number; renov: number }>()
    const ringkas = { kemitraan_baru: 0, kemitraan_ada: 0, mitra_baru: 0, cash_in_baru: 0, cash_in_ada: 0 }
    const catatan: Catatan[] = [...lewati]
    const contoh: { baris: number; no_fppk: string; nama: string; paket: string; kode_drm: string; persen: number; nilai: number; status: string }[] = []

    for (const b of hasil) {
      const [ada] = await conn.query<RowDataPacket[]>('SELECT id FROM kemitraan WHERE no_fppk = ? OR nomor_urut = ?', [b.no_fppk, b.nomor_urut])
      if (ada.length) {
        // Kemitraan sudah ada: data mitranya tetap dilengkapi dari file (kolom kosong tidak menimpa)
        const [km] = await conn.query<RowDataPacket[]>('SELECT mitra_id FROM kemitraan WHERE id = ?', [ada[0].id])
        await lengkapiMitra(conn, km[0].mitra_id, b.mitra)
        ringkas.kemitraan_ada++
        contoh.push({ baris: b.baris, no_fppk: b.no_fppk, nama: b.mitra.nama, paket: b.paket, kode_drm: b.kode_drm, persen: b.persen, nilai: b.nilai_kepemilikan, status: 'sudah ada' })
        continue
      }
      if (!b.persen) catatan.push({ baris: b.baris, pesan: `${b.no_fppk}: persen kepemilikan kosong, tetap diimpor dengan 0%` })
      if (!b.kode_drm) catatan.push({ baris: b.baris, pesan: `${b.no_fppk}: kode DRM kosong, cabang tidak terisi` })
      if (!b.paket) catatan.push({ baris: b.baris, pesan: `${b.no_fppk}: paket kosong` })
      const cabangId = await idCabang(conn, b.kode_drm, b.cabang, cabangCache)
      const paket = await idPaket(conn, b.paket, paketCache)
      const mitra = await idMitra(conn, b.mitra)
      if (mitra.baru) ringkas.mitra_baru++
      await conn.query(
        `INSERT INTO kemitraan (nomor_urut, tanggal, no_fppk, no_mou, no_pemberitahuan, mitra_id, paket_id, cabang_id, persen,
          nilai_kepemilikan, biaya_sewa_ruko, biaya_renovasi, link_fppk, link_mou) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.nomor_urut, b.tanggal, b.no_fppk, b.no_mou, b.no_pemberitahuan, mitra.id, paket?.id ?? null, cabangId, b.persen,
          b.nilai_kepemilikan, b.biaya_sewa_ruko ?? paket?.sewa ?? 0, b.biaya_renovasi ?? paket?.renov ?? 0, b.link_fppk, b.link_mou])
      ringkas.kemitraan_baru++
      contoh.push({ baris: b.baris, no_fppk: b.no_fppk, nama: b.mitra.nama, paket: b.paket, kode_drm: b.kode_drm, persen: b.persen, nilai: b.nilai_kepemilikan, status: 'baru' })
    }

    if (cashIn && cashIn.data.length) {
      if (!cashIn.bulan) catatan.push({ baris: 0, pesan: 'Bulan rekap cash in tidak terbaca; cash in tidak diimpor' })
      else {
        const tanggal = `${tahunCashIn}-${String(cashIn.bulan).padStart(2, '0')}-01`
        // Pembayaran dengan nama & nominal sama bisa sah lebih dari sekali: bandingkan jumlah kemunculannya
        const terpakai = new Map<string, number>()
        for (const c of cashIn.data) {
          const kunci = `${c.nama}|${c.nominal}`
          const ke = (terpakai.get(kunci) ?? 0) + 1
          terpakai.set(kunci, ke)
          const [ada] = await conn.query<RowDataPacket[]>(
            "SELECT COUNT(*) AS n FROM cash_in WHERE tanggal = ? AND nama = ? AND nominal = ? AND keterangan = 'Impor rekap'", [tanggal, c.nama, c.nominal])
          if (Number(ada[0].n) >= ke) { ringkas.cash_in_ada++; continue }
          const cabangId = await idCabang(conn, c.kode_drm, '', cabangCache)
          await conn.query("INSERT INTO cash_in (tanggal, nama, cabang_id, nominal, keterangan) VALUES (?, ?, ?, ?, 'Impor rekap')",
            [tanggal, c.nama, cabangId, c.nominal])
          ringkas.cash_in_baru++
        }
      }
    }

    if (simpan) await conn.commit()
    else await conn.rollback() // pratinjau: hitung semuanya, tapi jangan simpan
    return {
      disimpan: simpan,
      ringkas,
      catatan,
      kemitraan: contoh,
      cash_in: cashIn ? { bulan: cashIn.bulan, tahun: tahunCashIn, jumlah: cashIn.data.length, total: cashIn.data.reduce((s, c) => s + c.nominal, 0) } : null,
    }
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}))
