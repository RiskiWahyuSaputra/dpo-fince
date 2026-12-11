// Keamanan login: logout otomatis bila tidak aktif, dan login password boleh/tidak (tersimpan di tabel pengaturan).
import { rows } from '../db.ts'

/** Pilihan logout otomatis (menit tidak aktif); 0 = tidak pernah (sesi tetap habis setelah 7 hari) */
export const PILIHAN_DIAM_MENIT = [15, 30, 60, 120, 240, 480, 0]
const BAWAAN_DIAM_MENIT = 120

export type Keamanan = { diam_menit: number; password_aktif: boolean }

let cache: { nilai: Keamanan; waktu: number } | undefined

export async function ambilKeamanan(segar = false): Promise<Keamanan> {
  if (!segar && cache && Date.now() - cache.waktu < 30_000) return cache.nilai
  const r = await rows<{ kunci: string; nilai: string }>(
    "SELECT kunci, nilai FROM pengaturan WHERE kunci IN ('sesi_diam_menit', 'login_password_aktif')")
  const peta = Object.fromEntries(r.map((x) => [x.kunci, x.nilai]))
  const menit = Number(peta.sesi_diam_menit ?? BAWAAN_DIAM_MENIT)
  const nilai = {
    diam_menit: PILIHAN_DIAM_MENIT.includes(menit) ? menit : BAWAAN_DIAM_MENIT,
    password_aktif: peta.login_password_aktif !== '0',
  }
  cache = { nilai, waktu: Date.now() }
  return nilai
}

export const lupakanCacheKeamanan = () => { cache = undefined }
