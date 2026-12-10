// Ekspor laporan (Excel .xlsx dan PDF) untuk satu bulan atau setahun dirinci per bulan.
// Setiap menu (invoice, kuitansi, tukar voucher) cukup mendefinisikan Laporan: kolom, kotak ringkasan, catatan.
import PDFDocument from 'pdfkit'
import writeXlsxFile, { type Row, type Sheet } from 'write-excel-file/node'

/** bulan: 'YYYY-MM' untuk satu bulan; tahun: 'YYYY' untuk setahun per bulan */
export type Periode = { bulan: string } | { tahun: string }
type Nilai = string | number

export type Kolom<T> = {
  judul: string
  tipe: 'teks' | 'uang' | 'tanggal' | 'angka' | 'persen'
  nilai: (r: T) => Nilai
  /** baris kedua (abu-abu) di PDF, mis. catatan */
  sub?: (r: T) => string
  /** dijumlahkan di baris total dan rekap per bulan */
  total?: boolean
  excel: number // lebar kolom Excel (karakter)
  pdf: number // lebar kolom PDF (pt); 0 = sisa lebar
}

export type Laporan<T> = {
  judul: string // mis. 'Rekap Invoice'
  satuan: string // mis. 'invoice', untuk "Total 12 invoice"
  kolom: Kolom<T>[]
  kotak: (d: T[]) => { label: string; nilai: string; sorot?: boolean }[]
  catatan?: (d: T[]) => string[]
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
export const tglIndo = (iso: string) => {
  const [y, m, d] = String(iso).split('-')
  return `${Number(d)} ${BULAN[Number(m) - 1]} ${y}`
}
export const namaBulan = (ym: string) => `${BULAN[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`
export const labelPeriode = (p: Periode) => ('bulan' in p ? namaBulan(p.bulan) : `Tahun ${p.tahun}`)
export const rupiah = (n: number) => `Rp${new Intl.NumberFormat('id-ID').format(Math.floor(Number(n) || 0))}`
export const persen = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n)}%`
export const jumlahkan = <T>(d: T[], f: (r: T) => number) => d.reduce((s, x) => s + (Number(f(x)) || 0), 0)

/** Data dikelompokkan per bulan (1-12) berdasarkan field tanggal 'YYYY-MM-DD' */
const perBulan = <T extends { tanggal: string }>(data: T[]) =>
  BULAN.map((nama, i) => ({ nama, data: data.filter((x) => Number(String(x.tanggal).slice(5, 7)) === i + 1) }))

const hurufKolom = (i: number) => String.fromCharCode(65 + i) // cukup untuk < 26 kolom

/** Periode yang diminta lewat query (?bulan=2026-12 atau ?tahun=2026) */
export function periodeDariQuery(q: Record<string, unknown>): Periode | null {
  if (typeof q.bulan === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(q.bulan)) return { bulan: q.bulan }
  if (typeof q.tahun === 'string' && /^\d{4}$/.test(q.tahun)) return { tahun: q.tahun }
  return null
}

/** Potongan WHERE untuk kolom tanggal sesuai periode */
export const wherePeriode = (kolom: string, p: Periode) =>
  'bulan' in p
    ? { sql: `DATE_FORMAT(${kolom}, '%Y-%m') = ?`, params: [p.bulan] }
    : { sql: `YEAR(${kolom}) = ?`, params: [Number(p.tahun)] }

// ---------- Excel ----------

const RP = '"Rp"#,##0'
const GARIS = { borderStyle: 'thin' as const, borderColor: '#DCE7F1' }
const GARIS_TEBAL = { borderStyle: 'thin' as const, borderColor: '#B8C4E8' }
const judulKolom = (v: string) => ({ value: v, fontWeight: 'bold' as const, backgroundColor: '#E8EDFB', ...GARIS_TEBAL })
const latarTotal = { value: '', backgroundColor: '#F2F5FC', ...GARIS_TEBAL }
const rumus = (f: string, format = RP) => ({ ...latarTotal, value: f, type: 'Formula' as const, format, fontWeight: 'bold' as const })

function selExcel<T>(k: Kolom<T>, r: T) {
  const v = k.nilai(r)
  if (k.tipe === 'tanggal') return { value: new Date(`${v}T00:00:00Z`), type: Date, format: 'dd/mm/yyyy', ...GARIS }
  if (k.tipe === 'uang') return { value: Number(v) || 0, type: Number, format: RP, ...GARIS }
  if (k.tipe === 'persen') return { value: (Number(v) || 0) / 100, type: Number, format: '0.##%', ...GARIS }
  if (k.tipe === 'angka') return { value: Number(v) || 0, type: Number, ...GARIS }
  const teks = k.sub?.(r) ? `${v} — ${k.sub(r)}` : String(v ?? '')
  return { value: teks, ...GARIS } // teks: nomor rekening dll. tidak kehilangan nol di depan
}

const kepalaSheet = (judul: string, perusahaan: string, periode: string): Row[] => [
  [{ value: judul, fontWeight: 'bold', fontSize: 14 }], [perusahaan], [`Periode: ${periode}`], [],
]

/** Sheet rincian; baris data mulai di baris 6 */
function sheetRincian<T>(lap: Laporan<T>, nama: string, data: T[], perusahaan: string, periode: string): Sheet<Buffer> {
  const kol: Kolom<T>[] = [{ judul: 'No', tipe: 'angka', nilai: () => 0, excel: 5, pdf: 0 }, ...lap.kolom]
  const rows: Row[] = [
    ...kepalaSheet(lap.judul, perusahaan, periode),
    kol.map((k) => judulKolom(k.judul)),
    ...data.map((r, i): Row => [{ value: i + 1, type: Number, ...GARIS }, ...lap.kolom.map((k) => selExcel(k, r))]),
  ]
  const awal = 6, akhir = 5 + data.length
  rows.push(kol.map((k, i) => {
    if (i === 0) return { ...latarTotal, value: `Total ${data.length} ${lap.satuan}`, fontWeight: 'bold' as const }
    if (!k.total) return latarTotal
    return data.length ? rumus(`SUM(${hurufKolom(i)}${awal}:${hurufKolom(i)}${akhir})`) : { ...latarTotal, value: 0, type: Number, format: RP, fontWeight: 'bold' as const }
  }))
  const catatan = lap.catatan?.(data) ?? []
  if (catatan.length) rows.push([], ...catatan.map((c): Row => [c]))
  return { sheet: nama, data: rows, stickyRowsCount: 5, columns: kol.map((k) => ({ width: k.excel })) }
}

/** Sheet ringkasan 12 bulan; baris bulan di baris 6-17 */
function sheetRekapTahun<T extends { tanggal: string }>(lap: Laporan<T>, tahun: string, data: T[], perusahaan: string): Sheet<Buffer> {
  const totalKol = lap.kolom.filter((k) => k.total)
  const rows: Row[] = [
    ...kepalaSheet(`${lap.judul} ${tahun}`, perusahaan, `Tahun ${tahun}`),
    ['Bulan', `Jumlah ${lap.satuan}`, ...totalKol.map((k) => k.judul)].map(judulKolom),
    ...perBulan(data).map((b): Row => [
      { value: b.nama, ...GARIS }, { value: b.data.length, type: Number, ...GARIS },
      ...totalKol.map((k) => ({ value: jumlahkan(b.data, (r) => Number(k.nilai(r))), type: Number, format: RP, ...GARIS })),
    ]),
    [{ ...latarTotal, value: 'Total', fontWeight: 'bold' }, rumus('SUM(B6:B17)', '0'), ...totalKol.map((_, i) => rumus(`SUM(${hurufKolom(i + 2)}6:${hurufKolom(i + 2)}17)`))],
    [], ['Rincian ada di sheet masing-masing bulan.'],
  ]
  return { sheet: `Rekap ${tahun}`, data: rows, stickyRowsCount: 5, columns: [{ width: 14 }, { width: 14 }, ...totalKol.map(() => ({ width: 18 }))] }
}

export async function buatExcel<T extends { tanggal: string }>(lap: Laporan<T>, data: T[], periode: Periode, perusahaan: string): Promise<Buffer> {
  if ('bulan' in periode) {
    return writeXlsxFile([sheetRincian(lap, BULAN[Number(periode.bulan.slice(5, 7)) - 1], data, perusahaan, namaBulan(periode.bulan))]).toBuffer()
  }
  const sheets = [sheetRekapTahun(lap, periode.tahun, data, perusahaan)]
  for (const b of perBulan(data)) if (b.data.length) sheets.push(sheetRincian(lap, b.nama, b.data, perusahaan, `${b.nama} ${periode.tahun}`))
  return writeXlsxFile(sheets).toBuffer()
}

// ---------- PDF ----------

const WARNA = { judul: '#25396F', teks: '#334155', abu: '#6C7A9C', garis: '#DCE7F1', kepala: '#E8EDFB', total: '#F2F5FC', hijau: '#146C43' }
type KolomPdf = { j: string; w: number; a?: 'left' | 'right' | 'center' }

export function buatPdf<T extends { tanggal: string }>(lap: Laporan<T>, data: T[], periode: Periode, perusahaan: string): Promise<Buffer> {
  const label = labelPeriode(periode)
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true, info: { Title: `${lap.judul} - ${label}`, Author: perusahaan } })
  const potongan: Buffer[] = []
  doc.on('data', (b: Buffer) => potongan.push(b))
  const selesai = new Promise<Buffer>((ok) => doc.on('end', () => ok(Buffer.concat(potongan))))

  const kiri = doc.page.margins.left
  const lebar = doc.page.width - kiri - doc.page.margins.right
  const bawah = () => doc.page.height - doc.page.margins.bottom - 20
  const pad = 5

  /** Tabel sederhana; kepala kolom diulang bila pindah halaman. Sel boleh 2 baris (baris kedua abu-abu). */
  function tabel(kol: KolomPdf[], isi: [string, string?][][], total?: string[], kosong = 'Tidak ada data.') {
    const sisa = kol.find((k) => k.w === 0)
    if (sisa) sisa.w = lebar - kol.reduce((s, k) => s + k.w, 0)
    const baris = (sel: [string, string?][], o: { tebal?: boolean; latar?: string; warna?: string } = {}) => {
      doc.font(o.tebal ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
      const lw = (i: number) => kol[i].w - 2 * pad
      const tinggi = Math.max(...sel.map(([t, s], i) => doc.heightOfString(t || ' ', { width: lw(i) }) + (s ? doc.fontSize(7.5).heightOfString(s, { width: lw(i) }) + 1 : 0))) + 2 * pad + 2
      doc.fontSize(8.5)
      if (doc.y + tinggi > bawah()) { doc.addPage(); kepala() }
      const y = doc.y
      if (o.latar) doc.rect(kiri, y, lebar, tinggi).fill(o.latar)
      let x = kiri
      sel.forEach(([t, s], i) => {
        doc.fillColor(o.warna ?? WARNA.teks).font(o.tebal ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5)
          .text(t, x + pad, y + pad + 1, { width: lw(i), align: kol[i].a ?? 'left' })
        if (s) doc.fillColor(WARNA.abu).font('Helvetica').fontSize(7.5).text(s, x + pad, doc.y + 1, { width: lw(i), align: kol[i].a ?? 'left' })
        x += kol[i].w
      })
      doc.moveTo(kiri, y + tinggi).lineTo(kiri + lebar, y + tinggi).lineWidth(0.6).strokeColor(WARNA.garis).stroke()
      doc.x = kiri
      doc.y = y + tinggi
    }
    const kepala = () => baris(kol.map((k) => [k.j]), { tebal: true, latar: WARNA.kepala, warna: WARNA.judul })
    kepala()
    if (!isi.length) baris(kol.map((_, i) => [i === 1 ? kosong : '']), { warna: WARNA.abu })
    isi.forEach((r) => baris(r))
    if (total) baris(total.map((t) => [t]), { tebal: true, latar: WARNA.total, warna: WARNA.judul })
  }

  const teksPdf = (k: Kolom<T>, r: T): string => {
    const v = k.nilai(r)
    if (k.tipe === 'uang') return rupiah(Number(v))
    if (k.tipe === 'tanggal') return tglIndo(String(v))
    if (k.tipe === 'persen') return persen(Number(v))
    return String(v ?? '')
  }
  const rata = (k: Kolom<T>): KolomPdf['a'] => (k.tipe === 'uang' || k.tipe === 'angka' ? 'right' : k.tipe === 'persen' ? 'center' : 'left')

  const rincian = (d: T[]) => {
    tabel(
      [{ j: 'No', w: 26, a: 'center' }, ...lap.kolom.map((k) => ({ j: k.judul, w: k.pdf, a: rata(k) }))],
      d.map((r, i) => [[String(i + 1)], ...lap.kolom.map((k): [string, string?] => [teksPdf(k, r), k.sub?.(r) || undefined])]),
      ['', ...lap.kolom.map((k, i) => (k.total ? rupiah(jumlahkan(d, (r) => Number(k.nilai(r)))) : i === 0 ? `Total ${d.length} ${lap.satuan}` : ''))],
      `Tidak ada ${lap.satuan} pada periode ini.`,
    )
    const catatan = lap.catatan?.(d) ?? []
    if (catatan.length) {
      doc.moveDown(0.6).fillColor(WARNA.abu).font('Helvetica').fontSize(8.5)
      for (const c of catatan) doc.text(c, kiri)
    }
  }

  // Kepala laporan + kotak ringkasan
  doc.fillColor(WARNA.judul).font('Helvetica-Bold').fontSize(16).text(lap.judul, kiri, 36)
  doc.fillColor(WARNA.abu).font('Helvetica').fontSize(9.5).text(`${perusahaan}  ·  Periode: ${label}`)
  doc.moveDown(0.8)
  const kotak = lap.kotak(data)
  const lk = (lebar - (kotak.length - 1) * 10) / kotak.length
  const yk = doc.y
  kotak.forEach((b, i) => {
    const x = kiri + i * (lk + 10)
    doc.roundedRect(x, yk, lk, 42, 6).fillAndStroke(b.sorot ? '#E9F8F0' : '#F5F7FC', WARNA.garis)
    doc.fillColor(WARNA.abu).font('Helvetica').fontSize(8.5).text(b.label, x + 10, yk + 8, { width: lk - 20 })
    doc.fillColor(b.sorot ? WARNA.hijau : WARNA.judul).font('Helvetica-Bold').fontSize(12).text(b.nilai, x + 10, yk + 21, { width: lk - 20 })
  })
  doc.x = kiri
  doc.y = yk + 58

  if ('bulan' in periode) {
    rincian(data)
  } else {
    const bulan = perBulan(data)
    const totalKol = lap.kolom.filter((k) => k.total)
    doc.fillColor(WARNA.judul).font('Helvetica-Bold').fontSize(12).text(`Rekap per bulan ${periode.tahun}`, kiri).moveDown(0.5)
    tabel(
      [{ j: 'Bulan', w: 0 }, { j: `Jumlah ${lap.satuan}`, w: 100, a: 'right' }, ...totalKol.map((k) => ({ j: k.judul, w: 130, a: 'right' as const }))],
      bulan.map((b) => [[b.nama], [String(b.data.length)], ...totalKol.map((k): [string] => [rupiah(jumlahkan(b.data, (r) => Number(k.nilai(r))))])]),
      ['Total', String(data.length), ...totalKol.map((k) => rupiah(jumlahkan(data, (r) => Number(k.nilai(r)))))],
    )
    // Rincian tiap bulan yang ada datanya, masing-masing mulai di halaman baru
    for (const b of bulan) {
      if (!b.data.length) continue
      doc.addPage()
      doc.fillColor(WARNA.judul).font('Helvetica-Bold').fontSize(12).text(`${b.nama} ${periode.tahun}`, kiri)
      doc.fillColor(WARNA.abu).font('Helvetica').fontSize(9).text(`${b.data.length} ${lap.satuan}`, kiri).moveDown(0.5)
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
      .text(`${lap.judul} · ${label} · Halaman ${i + 1} dari ${rentang.count}`, kiri + lebar / 2, y, { width: lebar / 2, align: 'right', lineBreak: false })
  }
  doc.end()
  return selesai
}
