const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** 264, '2026-12-03', 'DR-BDV', 'FPPK' -> '264/DR-BDV/FPPK/XII/2026' */
export function formatNomor(urut: number, tanggal: string, kode: string, jenis: string) {
  const [y, m] = tanggal.split('-')
  return `${urut}/${kode}/${jenis}/${ROMAWI[Number(m) - 1]}/${y}`
}

export function semuaNomor(urut: number, tanggal: string, kode: string) {
  return {
    no_fppk: formatNomor(urut, tanggal, kode, 'FPPK'),
    no_mou: formatNomor(urut, tanggal, kode, 'MOU'),
    no_pemberitahuan: formatNomor(urut, tanggal, kode, 'SP'),
  }
}

/** Ambil angka urut di depan nomor: '259/DR-BDV/FFPK/XI/2026' -> 259 */
export function urutDariNomor(nomor: string): number | null {
  const m = /^\s*(\d+)\s*\//.exec(nomor)
  return m ? Number(m[1]) : null
}
