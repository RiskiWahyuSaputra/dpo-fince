// Membaca foto struk / nota pembelian dengan AI vision di Groq (API kompatibel OpenAI).
// .env: GROQ_API_KEY (wajib), GROQ_MODEL (opsional, boleh beberapa dipisah koma: dicoba berurutan).
import { z } from 'zod'
import { HttpError } from './http.ts'

/** Kategori pengeluaran. Samakan dengan src/lib/pengeluaran.ts */
export const KATEGORI = [
  'Bahan & perlengkapan', 'Operasional kantor', 'Konsumsi', 'Transportasi & BBM', 'Perawatan & perbaikan', 'Lainnya',
] as const
/** Dua buku pengeluaran yang dipisah datanya */
export const BUKU = { lion: 'Lion', universal: 'Universal', vacation: 'Vacation' } as const
export type Buku = keyof typeof BUKU
/** Kategori per buku: Universal punya tambahan Listrik & air; Vacation untuk biaya liburan */
export const KATEGORI_VACATION = [
  'Kendaraan', 'Hotel', 'Villa', 'Tiket perjalanan', 'Makan & minum', 'Wisata & hiburan', 'Oleh-oleh', 'Lainnya',
] as const
export const KATEGORI_BUKU: Record<Buku, readonly string[]> = {
  lion: KATEGORI,
  universal: [...KATEGORI.filter((k) => k !== 'Lainnya'), 'Listrik & air', 'Lainnya'],
  vacation: KATEGORI_VACATION,
}
export const bukuValid = (v: unknown): Buku | null => (typeof v === 'string' && Object.hasOwn(BUKU, v) ? (v as Buku) : null)

export const METODE_BAYAR = ['Tunai', 'Transfer', 'QRIS', 'Kartu debit', 'Kartu kredit', 'E-wallet'] as const

const MODEL_BAWAAN = 'qwen/qwen3.8-27b,meta-llama/llama-4-scout-17b-16e-instruct'
const URL_GROQ = () => process.env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions'
const daftarModel = () => (process.env.GROQ_MODEL || MODEL_BAWAAN).split(',').map((m) => m.trim()).filter(Boolean)
export const aiAktif = () => Boolean(process.env.GROQ_API_KEY)

const buatPrompt = (kategori: readonly string[]) => `Kamu membaca foto struk, nota, atau faktur pembelian dari Indonesia untuk pembukuan pengeluaran.
Balas HANYA dengan satu objek JSON (tanpa teks lain) dengan bentuk:
{
  "struk": true,                       // false bila gambar bukan struk/nota/bukti pembelian
  "toko": "nama penerima pembayaran (toko/penjual/penyedia jasa)",
  "tanggal": "YYYY-MM-DD" atau null,   // tanggal transaksi di struk
  "metode_bayar": salah satu ${JSON.stringify(METODE_BAYAR)} atau "",
  "item": [{ "nama": "nama barang", "qty": 1, "harga": 0, "jumlah": 0 }],
  "diskon": 0,                         // total potongan (angka positif)
  "pajak": 0,                          // PPN + biaya layanan/admin
  "total": 0,                          // jumlah akhir yang dibayar
  "kategori": salah satu ${JSON.stringify(kategori)},
  "keyakinan": "tinggi" | "sedang" | "rendah",
  "catatan": "bagian yang buram/meragukan, kosong bila jelas"
}
Aturan:
- Semua uang dalam Rupiah sebagai bilangan bulat. Format Indonesia: titik = pemisah ribuan ("25.000" = 25000, "1.250.500" = 1250500), koma = desimal.
- "total" adalah TOTAL/GRAND TOTAL/TOTAL BAYAR setelah diskon dan pajak, BUKAN uang tunai yang diberikan dan BUKAN kembalian.
- "jumlah" tiap item = qty x harga (setelah diskon per item bila ada). Lewati baris yang bukan barang (subtotal, tunai, kembalian, poin, member).
- Tanggal ditulis dd/mm/yy atau dd-mm-yyyy di Indonesia (hari dulu). Bila tidak terbaca, null.
- Pilih kategori yang paling cocok dari daftar; bila ragu "Lainnya".
- Jangan mengarang. Bila sebuah angka tidak terbaca, isi 0 dan sebutkan di "catatan".`

const angka = z.preprocess((v) => {
  if (typeof v === 'number') return v
  if (typeof v === 'string') {
    const s = v.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
    return Number(s)
  }
  return 0
}, z.number().catch(0)).transform((n) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0))

const skema = z.object({
  struk: z.boolean().catch(true),
  toko: z.string().catch('').transform((s) => s.trim().slice(0, 150)),
  tanggal: z.string().nullable().catch(null),
  metode_bayar: z.string().catch(''),
  item: z.array(z.object({
    nama: z.string().catch('').transform((s) => s.trim().slice(0, 150)),
    qty: z.preprocess((v) => Number(String(v).replace(',', '.')), z.number().positive().catch(1)),
    harga: angka,
    jumlah: angka,
  })).catch([]),
  diskon: angka,
  pajak: angka,
  total: angka,
  kategori: z.string().catch('Lainnya'),
  keyakinan: z.enum(['tinggi', 'sedang', 'rendah']).catch('sedang'),
  catatan: z.string().catch(''),
})

export type ItemStruk = { nama: string; jumlah: number }
export type HasilStruk = {
  toko: string; tanggal: string; metode_bayar: string; item: ItemStruk[]
  diskon: number; pajak: number; total: number; kategori: string
  perlu_cek: boolean; catatan_ai: string; model: string
}

/** Ambil objek JSON dari jawaban model (buang blok <think> dan pagar ```json bila ada) */
function ambilJson(teks: string) {
  const bersih = teks.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '')
  const awal = bersih.indexOf('{'), akhir = bersih.lastIndexOf('}')
  if (awal < 0 || akhir <= awal) throw new Error('jawaban AI bukan JSON')
  return JSON.parse(bersih.slice(awal, akhir + 1))
}

const hariIni = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10) // WIB

/** Rapikan hasil AI dan tandai bagian yang perlu dicek manusia */
export function rapikan(mentah: unknown, model: string, daftarKategori: readonly string[] = KATEGORI): HasilStruk {
  const d = skema.parse(mentah)
  if (!d.struk) throw new HttpError(422, 'Gambar ini sepertinya bukan struk atau nota pembelian.')
  const ragu: string[] = []

  const item = d.item
    .filter((x) => x.nama || x.jumlah)
    .map((x) => {
      const qty = Math.round(x.qty * 1000) / 1000
      const jumlah = x.jumlah || Math.round(qty * x.harga)
      // Yang disimpan hanya keterangan + jumlah uang; banyaknya ditulis di keterangan bila lebih dari 1
      const nama = (x.nama || 'Barang').slice(0, 140)
      return { nama: qty !== 1 && qty > 0 ? `${nama} ×${String(qty).replace('.', ',')}` : nama, jumlah }
    })
  const subtotal = item.reduce((s, x) => s + x.jumlah, 0)
  let total = d.total
  if (!total && subtotal) {
    total = subtotal - d.diskon + d.pajak
    ragu.push('total tidak terbaca, dihitung dari rincian')
  }
  if (!total) throw new HttpError(422, 'Total belanja tidak terbaca. Foto ulang lebih dekat dan terang, atau isi manual.')
  if (subtotal && Math.abs(subtotal - d.diskon + d.pajak - total) > Math.max(100, total * 0.01)) {
    ragu.push('jumlah rincian tidak sama dengan total')
  }

  let tanggal = d.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(d.tanggal) ? d.tanggal : ''
  const t = tanggal ? new Date(`${tanggal}T00:00:00Z`) : null
  if (!t || Number.isNaN(t.getTime()) || tanggal > hariIni() || tanggal < '2000-01-01') {
    if (d.tanggal) ragu.push(`tanggal "${d.tanggal}" tidak masuk akal, diganti hari ini`)
    else ragu.push('tanggal tidak terbaca, diisi hari ini')
    tanggal = hariIni()
  }

  // Kategori bebas diketik pengguna: cocokkan ke daftar yang ada (abaikan besar-kecil huruf), selain itu "Lainnya"
  const kategori = daftarKategori.find((k) => k.toLowerCase() === d.kategori.trim().toLowerCase()) ?? 'Lainnya'
  const metode = (METODE_BAYAR as readonly string[]).find((m) => m.toLowerCase() === d.metode_bayar.trim().toLowerCase()) ?? ''
  if (!d.toko) ragu.push('nama penerima tidak terbaca')
  if (d.keyakinan === 'rendah') ragu.push('foto kurang jelas')
  if (d.catatan.trim()) ragu.unshift(d.catatan.trim())

  return {
    toko: d.toko || 'Penerima tidak terbaca', tanggal, metode_bayar: metode, item,
    diskon: d.diskon, pajak: d.pajak, total, kategori,
    perlu_cek: true, catatan_ai: ragu.join('; ').slice(0, 255), model,
  }
}

type JawabanGroq = { choices?: { message?: { content?: string } }[]; error?: { message?: string; code?: string } }

async function panggil(model: string, gambar: string, pakaiJsonMode: boolean, prompt: string) {
  const r = await fetch(URL_GROQ(), {
    method: 'POST',
    signal: AbortSignal.timeout(60_000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_completion_tokens: 2048,
      ...(pakaiJsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: [{ type: 'text', text: 'Baca struk ini.' }, { type: 'image_url', image_url: { url: gambar } }] },
      ],
    }),
  })
  const j = (await r.json().catch(() => ({}))) as JawabanGroq
  return { status: r.status, j }
}

/** Kirim foto ke Groq; coba model berikutnya bila model tidak tersedia */
export async function bacaStruk(isi: Buffer, mime: string, kategori: readonly string[] = KATEGORI): Promise<HasilStruk> {
  const prompt = buatPrompt(kategori)
  if (!aiAktif()) throw new HttpError(503, 'AI belum diatur di server (GROQ_API_KEY). Isi pengeluaran secara manual dulu.')
  const gambar = `data:${mime};base64,${isi.toString('base64')}`
  if (gambar.length > 4 * 1024 * 1024) throw new HttpError(413, 'Foto terlalu besar untuk dibaca AI (maks. sekitar 3 MB).')

  let pesanTerakhir = ''
  for (const model of daftarModel()) {
    let { status, j } = await panggil(model, gambar, true, prompt)
    // Sebagian model tidak mendukung mode JSON: ulangi tanpa itu
    if (status === 400 && /response_format|json/i.test(j.error?.message ?? '')) ({ status, j } = await panggil(model, gambar, false, prompt))
    if (status === 401) throw new HttpError(502, 'API key Groq ditolak. Periksa GROQ_API_KEY di server.')
    if (status === 429) throw new HttpError(429, 'Batas pemakaian AI Groq tercapai. Tunggu sebentar lalu coba lagi.')
    if (status === 404 || (status === 400 && /model/i.test(j.error?.message ?? ''))) {
      pesanTerakhir = j.error?.message ?? `model ${model} tidak tersedia`
      continue
    }
    if (status !== 200) throw new HttpError(502, `AI gagal membaca struk (${status}). Coba lagi.`)
    try {
      return rapikan(ambilJson(j.choices?.[0]?.message?.content ?? ''), model, kategori)
    } catch (e) {
      if (e instanceof HttpError) throw e
      throw new HttpError(502, 'Jawaban AI tidak bisa dibaca. Coba foto ulang atau isi manual.')
    }
  }
  console.error('Semua model Groq gagal:', pesanTerakhir)
  throw new HttpError(502, 'Model AI di Groq tidak tersedia. Atur GROQ_MODEL di server.')
}
