// Ekspor rekap tukar voucher ke Excel (.xlsx) dan PDF, untuk satu bulan atau setahun dirinci per bulan.
import PDFDocument from 'pdfkit'
import writeXlsxFile, { type Row, type Sheet } from 'write-excel-file/node'

export type BarisVoucher = {
  tanggal: string; nama: string; bank: string; no_rekening: string
  jumlah: number; admin_fee_persen: number; laba: number; dibayarkan: number; catatan: string
}
/** bulan: 'YYYY-MM' untuk satu bulan; tahun: 'YYYY' untuk setahun per bulan */
export type Periode = { bulan: string } | { tahun: string }
export type InfoEkspor = { perusahaan: string; periode: Periode }

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const tglIndo = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${Number(d)} ${BULAN[Number(m) - 1]} ${y}`
}
export const namaBulan = (ym: string) => `${BULAN[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`
export const labelPeriode = (p: Periode) => ('bulan' in p ? namaBulan(p.bulan) : `Tahun ${p.tahun}`)
const rupiah = (n: number) => `Rp${new Intl.NumberFormat('id-ID').format(Math.floor(n))}`
const persen = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n)}%`
const jml = (d: BarisVoucher[], k: 'jumlah' | 'laba' | 'dibayarkan') => d.reduce((s, x) => s + Number(x[k]), 0)

function perFee(data: BarisVoucher[]) {
  const peta = new Map<number, { n: number; laba: number }>()
  for (const x of data) {
    const d = Number(x.admin_fee_persen)
    const v = peta.get(d) ?? { n: 0, laba: 0 }
    peta.set(d, { n: v.n + 1, laba: v.laba + Number(x.laba) })
  }
  return [...peta.entries()].sort((a, b) => a[0] - b[0])
}

/** Data dikelompokkan per bulan (1-12), urut tanggal */
function perBulan(data: BarisVoucher[]) {
  return BULAN.map((nama, i) => ({ nama, data: data.filter((x) => Number(x.tanggal.slice(5, 7)) === i + 1) }))
}

// ---------- Excel ----------

const RP = '"Rp"#,##0'
const GARIS = { borderStyle: 'thin' as const, borderColor: '#DCE7F1' }
const GARIS_TEBAL = { borderStyle: 'thin' as const, borderColor: '#B8C4E8' }
const judulKolom = (v: string) => ({ value: v, fontWeight: 'bold' as const, backgroundColor: '#E8EDFB', ...GARIS_TEBAL })
const sel = (v: string) => ({ value: v, ...GARIS })
const angkaSel = (v: number, format?: string) => ({ value: v, type: Number, ...(format ? { format } : {}), ...GARIS })
const latarTotal = { value: '', backgroundColor: '#F2F5FC', ...GARIS_TEBAL }
const rumus = (f: string, format = RP) => ({ ...latarTotal, value: f, type: 'Formula' as const, format, fontWeight: 'bold' as const })

const kepalaSheet = (judul: string, info: InfoEkspor, periode: string): Row[] => [
  [{ value: judul, fontWeight: 'bold', fontSize: 14 }],
  [info.perusahaan],
  [`Periode: ${periode}`],
  [],
]

/** Sheet rincian transaksi; baris data mulai di baris 6 */
function sheetRincian(nama: string, data: BarisVoucher[], info: InfoEkspor, periode: string): Sheet<Buffer> {
  const rows: Row[] = [
    ...kepalaSheet('Rekap Tukar Saldo Voucher', info, periode),
    ['No', 'Tanggal', 'Nama', 'Bank', 'No. Rekening', 'Saldo Voucher', 'Admin Fee', 'Laba', 'Ditransfer', 'Catatan'].map(judulKolom),
    ...data.map((x, i): Row => [
      angkaSel(i + 1),
      { value: new Date(`${x.tanggal}T00:00:00Z`), type: Date, format: 'dd/mm/yyyy', ...GARIS },
      sel(x.nama), sel(x.bank),
      sel(x.no_rekening), // teks agar nol di depan tidak hilang
      angkaSel(Number(x.jumlah), RP), angkaSel(Number(x.admin_fee_persen) / 100, '0.##%'),
      angkaSel(Number(x.laba), RP), angkaSel(Number(x.dibayarkan), RP), sel(x.catatan),
    ]),
  ]
  const awal = 6, akhir = 5 + data.length
  const total = (k: string) => (data.length ? rumus(`SUM(${k}${awal}:${k}${akhir})`) : { ...latarTotal, value: 0, type: Number, format: RP, fontWeight: 'bold' as const })
  rows.push([
    { ...latarTotal, value: `Total ${data.length} transaksi`, fontWeight: 'bold' }, latarTotal, latarTotal, latarTotal, latarTotal,
    total('F'), latarTotal, total('H'), total('I'), latarTotal,
  ])
  const ringkas = perFee(data)
  if (ringkas.length) {
    rows.push([], [{ value: 'Laba per admin fee', fontWeight: 'bold' }])
    for (const [d, v] of ringkas) rows.push([`Admin fee ${persen(d)}`, `${v.n} transaksi`, { value: v.laba, type: Number, format: RP }])
  }
  return {
    sheet: nama, data: rows, stickyRowsCount: 5,
    columns: [{ width: 5 }, { width: 12 }, { width: 26 }, { width: 22 }, { width: 18 }, { width: 16 }, { width: 10 }, { width: 14 }, { width: 16 }, { width: 28 }],
  }
}

/** Sheet ringkasan 12 bulan; baris bulan di baris 6-17 */
function sheetRekapTahun(tahun: string, data: BarisVoucher[], info: InfoEkspor): Sheet<Buffer> {
  const rows: Row[] = [
    ...kepalaSheet(`Rekap Tukar Saldo Voucher ${tahun}`, info, `Tahun ${tahun}`),
    ['Bulan', 'Transaksi', 'Saldo Voucher', 'Laba (Admin Fee)', 'Ditransfer'].map(judulKolom),
    ...perBulan(data).map((b): Row => [
      sel(b.nama), angkaSel(b.data.length), angkaSel(jml(b.data, 'jumlah'), RP), angkaSel(jml(b.data, 'laba'), RP), angkaSel(jml(b.data, 'dibayarkan'), RP),
    ]),
    [{ ...latarTotal, value: 'Total', fontWeight: 'bold' }, rumus('SUM(B6:B17)', '0'), rumus('SUM(C6:C17)'), rumus('SUM(D6:D17)'), rumus('SUM(E6:E17)')],
    [],
    ['Rincian transaksi ada di sheet masing-masing bulan.'],
  ]
  return { sheet: `Rekap ${tahun}`, data: rows, stickyRowsCount: 5, columns: [{ width: 14 }, { width: 11 }, { width: 18 }, { width: 18 }, { width: 18 }] }
}

export async function excelVoucher(data: BarisVoucher[], info: InfoEkspor): Promise<Buffer> {
  const p = info.periode
  if ('bulan' in p) return writeXlsxFile([sheetRincian(BULAN[Number(p.bulan.slice(5, 7)) - 1], data, info, namaBulan(p.bulan))]).toBuffer()
  const sheets = [sheetRekapTahun(p.tahun, data, info)]
  for (const b of perBulan(data)) if (b.data.length) sheets.push(sheetRincian(b.nama, b.data, info, `${b.nama} ${p.tahun}`))
  return writeXlsxFile(sheets).toBuffer()
}

// ---------- PDF ----------

const WARNA = { judul: '#25396F', teks: '#334155', abu: '#6C7A9C', garis: '#DCE7F1', kepala: '#E8EDFB', total: '#F2F5FC', hijau: '#146C43' }
type Kolom = { j: string; w: number; a?: 'left' | 'right' | 'center' }

export function pdfVoucher(data: BarisVoucher[], info: InfoEkspor): Promise<Buffer> {
  const periode = labelPeriode(info.periode)
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true,
    info: { Title: `Rekap Tukar Voucher - ${periode}`, Author: info.perusahaan } })
  const potongan: Buffer[] = []
  doc.on('data', (b: Buffer) => potongan.push(b))
  const selesai = new Promise<Buffer>((ok) => doc.on('end', () => ok(Buffer.concat(potongan))))

  const kiri = doc.page.margins.left
  const lebar = doc.page.width - kiri - doc.page.margins.right
  const bawah = () => doc.page.height - doc.page.margins.bottom - 20
  const pad = 5

  /** Tabel sederhana; kepala kolom diulang bila pindah halaman */
  function tabel(kol: Kolom[], isi: string[][], total?: string[], kosong = 'Tidak ada data.') {
    const sisa = kol.find((k) => k.w === 0)
    if (sisa) sisa.w = lebar - kol.reduce((s, k) => s + k.w, 0)
    const baris = (sel: string[], o: { tebal?: boolean; latar?: string; warna?: string } = {}) => {
      doc.font(o.tebal ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
      const tinggi = Math.max(...sel.map((t, i) => doc.heightOfString(t, { width: kol[i].w - 2 * pad }))) + 2 * pad + 2
      if (doc.y + tinggi > bawah()) { doc.addPage(); kepala() }
      const y = doc.y
      if (o.latar) doc.rect(kiri, y, lebar, tinggi).fill(o.latar)
      let x = kiri
      sel.forEach((t, i) => {
        doc.fillColor(o.warna ?? WARNA.teks).font(o.tebal ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
          .text(t, x + pad, y + pad + 1, { width: kol[i].w - 2 * pad, align: kol[i].a ?? 'left' })
        x += kol[i].w
      })
      doc.moveTo(kiri, y + tinggi).lineTo(kiri + lebar, y + tinggi).lineWidth(0.6).strokeColor(WARNA.garis).stroke()
      doc.y = y + tinggi
    }
    const kepala = () => baris(kol.map((k) => k.j), { tebal: true, latar: WARNA.kepala, warna: WARNA.judul })
    kepala()
    if (!isi.length) baris(kol.map((_, i) => (i === 2 || kol.length < 3 ? kosong : '')), { warna: WARNA.abu })
    isi.forEach((r) => baris(r))
    if (total) baris(total, { tebal: true, latar: WARNA.total, warna: WARNA.judul })
  }

  const judulBagian = (t: string, sub?: string) => {
    if (doc.y + 70 > bawah()) doc.addPage()
    doc.fillColor(WARNA.judul).font('Helvetica-Bold').fontSize(12).text(t, kiri)
    if (sub) doc.fillColor(WARNA.abu).font('Helvetica').fontSize(9).text(sub, kiri)
    doc.moveDown(0.5)
  }

  const rincian = (d: BarisVoucher[]) => {
    tabel([
      { j: 'No', w: 26, a: 'center' }, { j: 'Tanggal', w: 96 }, { j: 'Nama', w: 0 }, { j: 'Bank', w: 110 },
      { j: 'No. Rekening', w: 88 }, { j: 'Saldo', w: 84, a: 'right' }, { j: 'Admin fee', w: 52, a: 'center' },
      { j: 'Laba', w: 70, a: 'right' }, { j: 'Ditransfer', w: 84, a: 'right' },
    ], d.map((x, i) => [
      String(i + 1), tglIndo(x.tanggal), x.catatan ? `${x.nama}\n${x.catatan}` : x.nama, x.bank, x.no_rekening,
      rupiah(Number(x.jumlah)), persen(Number(x.admin_fee_persen)), rupiah(Number(x.laba)), rupiah(Number(x.dibayarkan)),
    ]), ['', '', `Total ${d.length} transaksi`, '', '', rupiah(jml(d, 'jumlah')), '', rupiah(jml(d, 'laba')), rupiah(jml(d, 'dibayarkan'))],
    'Tidak ada transaksi pada periode ini.')
    const ringkas = perFee(d)
    if (ringkas.length) {
      doc.moveDown(0.6).fillColor(WARNA.abu).font('Helvetica').fontSize(8.5)
        .text(`Laba per admin fee:  ${ringkas.map(([f, v]) => `${persen(f)} · ${v.n} transaksi · ${rupiah(v.laba)}`).join('   |   ')}`, kiri)
    }
  }

  // Kepala laporan + kotak ringkasan
  doc.fillColor(WARNA.judul).font('Helvetica-Bold').fontSize(16).text('Rekap Tukar Saldo Voucher', kiri, 36)
  doc.fillColor(WARNA.abu).font('Helvetica').fontSize(9.5).text(`${info.perusahaan}  ·  Periode: ${periode}`)
  doc.moveDown(0.8)
  const kotak = [
    ['Transaksi', String(data.length)], ['Saldo voucher', rupiah(jml(data, 'jumlah'))],
    ['Ditransfer', rupiah(jml(data, 'dibayarkan'))], ['Total laba admin fee', rupiah(jml(data, 'laba'))],
  ]
  const lk = (lebar - 3 * 10) / 4
  const yk = doc.y
  kotak.forEach(([l, v], i) => {
    const x = kiri + i * (lk + 10)
    doc.roundedRect(x, yk, lk, 42, 6).fillAndStroke(i === 3 ? '#E9F8F0' : '#F5F7FC', WARNA.garis)
    doc.fillColor(WARNA.abu).font('Helvetica').fontSize(8.5).text(l, x + 10, yk + 8, { width: lk - 20 })
    doc.fillColor(i === 3 ? WARNA.hijau : WARNA.judul).font('Helvetica-Bold').fontSize(12).text(v, x + 10, yk + 21, { width: lk - 20 })
  })
  doc.x = kiri
  doc.y = yk + 58

  const p = info.periode
  if ('bulan' in p) {
    rincian(data)
  } else {
    const bulan = perBulan(data)
    judulBagian(`Rekap per bulan ${p.tahun}`)
    tabel([
      { j: 'Bulan', w: 0 }, { j: 'Transaksi', w: 90, a: 'right' }, { j: 'Saldo voucher', w: 140, a: 'right' },
      { j: 'Laba (admin fee)', w: 140, a: 'right' }, { j: 'Ditransfer', w: 140, a: 'right' },
    ], bulan.map((b) => [b.nama, String(b.data.length), rupiah(jml(b.data, 'jumlah')), rupiah(jml(b.data, 'laba')), rupiah(jml(b.data, 'dibayarkan'))]),
    ['Total', String(data.length), rupiah(jml(data, 'jumlah')), rupiah(jml(data, 'laba')), rupiah(jml(data, 'dibayarkan'))])
    // Rincian tiap bulan yang ada transaksinya, masing-masing mulai di halaman baru
    for (const b of bulan) {
      if (!b.data.length) continue
      doc.addPage()
      judulBagian(`${b.nama} ${p.tahun}`, `${b.data.length} transaksi · laba ${rupiah(jml(b.data, 'laba'))}`)
      rincian(b.data)
    }
  }

  // Kaki halaman: tanggal cetak dan nomor halaman
  const dicetak = `Dicetak ${tglIndo(new Date().toISOString().slice(0, 10))}`
  const rentang = doc.bufferedPageRange()
  for (let i = 0; i < rentang.count; i++) {
    doc.switchToPage(rentang.start + i)
    const y = doc.page.height - doc.page.margins.bottom - 8
    doc.page.margins.bottom = 0 // agar teks kaki tidak memicu halaman baru
    doc.fillColor(WARNA.abu).font('Helvetica').fontSize(8)
      .text(dicetak, kiri, y, { width: lebar / 2, lineBreak: false })
      .text(`Rekap Tukar Voucher · ${periode} · Halaman ${i + 1} dari ${rentang.count}`, kiri + lebar / 2, y, { width: lebar / 2, align: 'right', lineBreak: false })
  }
  doc.end()
  return selesai
}
