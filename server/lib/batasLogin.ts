// Batasi percobaan login yang salah agar password tidak bisa ditebak terus-menerus.
// Disimpan di memori proses (cukup untuk satu server); hilang bila aplikasi di-restart.
//   - per username + IP : 5 kali salah dalam 15 menit -> dikunci 15 menit
//   - per IP            : 20 kali salah dalam 15 menit -> IP dikunci 15 menit (menebak banyak username)
//   - per username      : 30 kali salah dari mana saja -> username dikunci 15 menit (serangan dari banyak IP)

export const JENDELA_MS = 15 * 60_000
export const KUNCI_MS = 15 * 60_000
const BATAS = { akunIp: 5, ip: 20, akun: 30 } as const
type Jenis = keyof typeof BATAS

type Catatan = { gagal: number[]; kunciSampai: number }
const peta = new Map<string, Catatan>()
const kunci = (j: Jenis, ip: string, akun: string) => (j === 'akunIp' ? `akunIp|${akun}|${ip}` : j === 'ip' ? `ip|${ip}` : `akun|${akun}`)

function ambil(k: string, sekarang: number) {
  const c = peta.get(k)
  if (!c) return undefined
  c.gagal = c.gagal.filter((t) => sekarang - t < JENDELA_MS)
  if (!c.gagal.length && c.kunciSampai <= sekarang) { peta.delete(k); return undefined }
  return c
}

/** Sisa detik terkunci (0 = boleh mencoba) */
export function cekTerkunci(ip: string, akun: string, sekarang = Date.now()) {
  let sisa = 0
  for (const j of Object.keys(BATAS) as Jenis[]) {
    const c = ambil(kunci(j, ip, akun), sekarang)
    if (c && c.kunciSampai > sekarang) sisa = Math.max(sisa, Math.ceil((c.kunciSampai - sekarang) / 1000))
  }
  return sisa
}

/** Catat satu kegagalan. Mengembalikan jenis kunci yang baru terpasang (bila ada) dan sisa percobaan akun+IP. */
export function catatGagal(ip: string, akun: string, sekarang = Date.now()) {
  const baru: Jenis[] = []
  for (const j of Object.keys(BATAS) as Jenis[]) {
    const k = kunci(j, ip, akun)
    const c = ambil(k, sekarang) ?? { gagal: [], kunciSampai: 0 }
    c.gagal.push(sekarang)
    if (c.gagal.length >= BATAS[j] && c.kunciSampai <= sekarang) {
      c.kunciSampai = sekarang + KUNCI_MS
      c.gagal = []
      baru.push(j)
    }
    peta.set(k, c)
  }
  const sisa = Math.max(0, BATAS.akunIp - (ambil(kunci('akunIp', ip, akun), sekarang)?.gagal.length ?? 0))
  return { baru, sisa }
}

/** Login berhasil: hapus hitungan salah untuk akun+IP ini */
export function catatBerhasil(ip: string, akun: string) {
  peta.delete(kunci('akunIp', ip, akun))
}

/** Daftar yang sedang terkunci, untuk halaman Pengguna */
export function daftarTerkunci(sekarang = Date.now()) {
  const hasil: { kunci: string; jenis: Jenis; ip: string | null; akun: string | null; sisa_detik: number }[] = []
  for (const [k] of peta) {
    const c = ambil(k, sekarang)
    if (!c || c.kunciSampai <= sekarang) continue
    const [j, a, b] = k.split('|') as [Jenis, string, string | undefined]
    hasil.push({
      kunci: k, jenis: j,
      ip: j === 'akunIp' ? b ?? null : j === 'ip' ? a : null,
      akun: j === 'ip' ? null : a,
      sisa_detik: Math.ceil((c.kunciSampai - sekarang) / 1000),
    })
  }
  return hasil.sort((x, y) => y.sisa_detik - x.sisa_detik)
}

/** Buka kunci secara manual (admin) */
export function bukaKunci(k: string) {
  return peta.delete(k)
}

/** Untuk uji: kosongkan semua catatan */
export function resetBatasLogin() {
  peta.clear()
}

export const labelSisa = (detik: number) => (detik >= 60 ? `${Math.ceil(detik / 60)} menit` : `${detik} detik`)
