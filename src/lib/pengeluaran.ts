// Pengeluaran dari struk. Kategori dan metode bayar: samakan dengan server/lib/bacaStruk.ts
import { tanggalPendek } from './format'
export const KATEGORI = [
  'Bahan & perlengkapan', 'Operasional kantor', 'Konsumsi', 'Transportasi & BBM', 'Perawatan & perbaikan', 'Lainnya',
] as const
export const METODE_BAYAR = ['Tunai', 'Transfer', 'QRIS', 'Kartu debit', 'Kartu kredit', 'E-wallet'] as const

/** Buku pengeluaran yang datanya terpisah; API sama, dibedakan kolom buku */
export const BUKU = {
  lion: { judul: 'Pengeluaran Lion', pendek: 'Lion', path: '/pengeluaran', ekspor: '/pengeluaran', ikon: 'pengeluaran', warna: 'stat-merah' },
  universal: { judul: 'Pengeluaran Universal', pendek: 'Universal', path: '/pengeluaran-universal', ekspor: '/pengeluaran-universal', ikon: 'universal', warna: 'stat-ungu' },
  vacation: { judul: 'Pengeluaran Vacation', pendek: 'Vacation', path: '/pengeluaran-vacation', ekspor: '/pengeluaran-vacation', ikon: 'vacation', warna: 'stat-biru' },
} as const
/** Urutan tampil buku di dashboard dan pilihan */
export const DAFTAR_BUKU = ['lion', 'universal', 'vacation'] as const
/** Vacation: form sederhana (kebutuhan, kategori, tanggal, cara bayar, total, bukti), tanpa rincian dan tanpa scan AI */
export const bukuSederhana = (b: Buku) => b === 'vacation'
export type Buku = keyof typeof BUKU
/** Kategori per buku: samakan dengan KATEGORI_BUKU di server/lib/bacaStruk.ts */
export const KATEGORI_BUKU: Record<Buku, readonly string[]> = {
  lion: KATEGORI,
  universal: [...KATEGORI.filter((k) => k !== 'Lainnya'), 'Listrik & air', 'Lainnya'],
  vacation: ['Kendaraan', 'Hotel', 'Villa', 'Tiket perjalanan', 'Makan & minum', 'Wisata & hiburan', 'Oleh-oleh', 'Lainnya'],
}

export type ItemPengeluaran = { nama: string; jumlah: number }
export type Pengeluaran = {
  id: number; buku: Buku; tanggal: string; toko: string; kategori: string; metode_bayar: string
  item: ItemPengeluaran[]; diskon: number; pajak: number; total: number; catatan: string
  sumber: 'ai' | 'manual'; perlu_cek: boolean; catatan_ai: string; dibuat_oleh: string; dibuat_pada: string; ada_foto: boolean
  /** Vacation: perjalanan tempat pengeluaran ini dicatat (null = belum masuk perjalanan) */
  perjalanan_id: number | null; perjalanan_asal: string; perjalanan_tujuan: string
}

/** Perjalanan vacation, mis. Bandung -> Bali. awal/akhir = tanggal pengeluaran pertama/terakhir */
export type Perjalanan = {
  id: number; asal: string; tujuan: string; tanggal_mulai: string | null; tanggal_selesai: string | null; catatan: string
  jumlah: number; total: number; awal: string | null; akhir: string | null; kategori: { kategori: string; total: number }[]
}
export const namaPerjalanan = (p: { asal: string; tujuan: string }) => (p.asal ? `${p.asal} → ${p.tujuan}` : p.tujuan)
/** Alamat halaman isi satu perjalanan; 'lepas' = pengeluaran vacation yang belum masuk perjalanan */
export const pathPerjalanan = (id: number | 'lepas' | null) => `/pengeluaran-vacation/tujuan/${id ?? 'lepas'}`

/** Warna tetap per kategori (dipakai di label dan grafik); kategori lama di luar daftar dapat warna dari namanya */
export const WARNA_KATEGORI: Record<string, string> = {
  'Bahan & perlengkapan': '#435ebe', 'Operasional kantor': '#57caeb', Konsumsi: '#ff7976',
  'Transportasi & BBM': '#f0a54a', 'Perawatan & perbaikan': '#b07ad6', 'Listrik & air': '#2bb3a3', Lainnya: '#8a94a6',
  Kendaraan: '#f0a54a', Hotel: '#435ebe', Villa: '#1f9e78', 'Tiket perjalanan': '#57caeb', 'Makan & minum': '#ff7976',
  'Wisata & hiburan': '#b07ad6', 'Oleh-oleh': '#d4a017',
}
export function warnaKategori(k: string): string {
  if (WARNA_KATEGORI[k]) return WARNA_KATEGORI[k]
  let h = 0
  for (const c of k.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360
  return `hsl(${h} 55% 55%)`
}

/**
 * Perkecil foto sebelum diunggah (sisi terpanjang maks. 1600 px, JPEG): hemat kuota dan cukup tajam untuk dibaca AI.
 * Foto HP yang miring dibetulkan otomatis oleh browser (EXIF orientation).
 */
export async function kompresFoto(file: File, maks = 1600, mutu = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
  if (!bmp) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size < 3 * 1024 * 1024) return file
    throw new Error('Format foto tidak didukung. Gunakan JPG atau PNG.')
  }
  const skala = Math.min(1, maks / Math.max(bmp.width, bmp.height))
  const kanvas = document.createElement('canvas')
  kanvas.width = Math.round(bmp.width * skala)
  kanvas.height = Math.round(bmp.height * skala)
  const ctx = kanvas.getContext('2d')!
  ctx.fillStyle = '#fff' // PNG transparan -> latar putih
  ctx.fillRect(0, 0, kanvas.width, kanvas.height)
  ctx.drawImage(bmp, 0, 0, kanvas.width, kanvas.height)
  bmp.close()
  return new Promise((ok, gagal) => kanvas.toBlob((b) => (b ? ok(b) : gagal(new Error('Gagal memproses foto'))), 'image/jpeg', mutu))
}

/** "3 Jan 2027 – 6 Jan 2027"; tanpa tanggal berangkat diambil dari tanggal pengeluaran pertama/terakhir */
export function rentangPerjalanan(p: Perjalanan): string {
  const a = p.tanggal_mulai ?? p.awal
  const b = p.tanggal_mulai ? p.tanggal_selesai : p.akhir
  if (!a) return 'Tanggal belum diisi'
  return !b || a === b ? tanggalPendek(a) : `${tanggalPendek(a)} – ${tanggalPendek(b)}`
}
