/** Cetak halaman; judul dokumen dipakai browser sebagai nama file PDF. */
export function cetak(namaFile: string) {
  const lama = document.title
  document.title = namaFile.replace(/[\\/:*?"<>|]+/g, '_').trim()
  window.print()
  document.title = lama
}
