// Pengeluaran dari struk. Kategori dan metode bayar: samakan dengan server/lib/bacaStruk.ts
export const KATEGORI = [
  'Bahan & perlengkapan', 'Operasional kantor', 'ATK & cetak', 'Konsumsi', 'Transportasi & BBM',
  'Listrik, air & internet', 'Perawatan & perbaikan', 'Lainnya',
] as const
export const METODE_BAYAR = ['Tunai', 'Transfer', 'QRIS', 'Kartu debit', 'Kartu kredit', 'E-wallet'] as const

export type ItemPengeluaran = { nama: string; qty: number; harga: number; jumlah: number }
export type Pengeluaran = {
  id: number; tanggal: string; toko: string; kategori: string; metode_bayar: string
  item: ItemPengeluaran[]; diskon: number; pajak: number; total: number; catatan: string
  sumber: 'ai' | 'manual'; perlu_cek: boolean; catatan_ai: string; dibuat_oleh: string; dibuat_pada: string; ada_foto: boolean
}

/** Warna tetap per kategori (dipakai di label dan grafik); kategori ketikan sendiri dapat warna dari namanya */
export const WARNA_KATEGORI: Record<string, string> = {
  'Bahan & perlengkapan': '#435ebe', 'Operasional kantor': '#57caeb', 'ATK & cetak': '#9694ff', Konsumsi: '#ff7976',
  'Transportasi & BBM': '#f0a54a', 'Listrik, air & internet': '#5ddab4', 'Perawatan & perbaikan': '#b07ad6', Lainnya: '#8a94a6',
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
