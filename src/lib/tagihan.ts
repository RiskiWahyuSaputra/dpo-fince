// Kondisi tagihan sebuah invoice (biasa maupun kasbon): sisa, jatuh tempo berikutnya, terlambat atau tidak.
// Dipakai daftar invoice (filter & urutan), dashboard (jatuh tempo), dan pesan WhatsApp.
import { angsuranBerikut, jadwalAngsuran, type Angsuran } from './angsuran'
import { hariIni } from './format'
import type { Invoice } from './types'

export type KondisiBayar = 'lunas' | 'sebagian' | 'belum'

export type InfoTagihan = {
  total: number
  dibayar: number
  sisa: number
  kondisi: KondisiBayar
  kasbon: boolean
  jadwal: Angsuran[]
  /** Kasbon: angsuran pertama yang belum lunas */
  berikut?: Angsuran
  /** Jatuh tempo tagihan berikutnya (angsuran berikutnya / "bayar sebelum"); null bila lunas atau tanpa batas */
  jatuhTempo: string | null
  /** Nominal yang ditagih berikutnya: sisa angsuran berikutnya, atau seluruh sisa invoice biasa */
  ditagih: number
  /** Jumlah yang sudah lewat jatuh tempo dan belum dibayar */
  tunggakan: number
  /** Kasbon: angsuran yang sudah lewat jatuh tempo dan belum lunas */
  tertunggak: Angsuran[]
  /** Yang perlu ditagih sekarang: seluruh tunggakan bila terlambat, selain itu tagihan berikutnya */
  segera: number
  /** "Angsuran ke-3" / "Angsuran ke-3–6" / "Invoice" */
  judul: string
  terlambat: boolean
}

export function infoTagihan(x: Invoice, hari = hariIni()): InfoTagihan {
  const total = Number(x.total), dibayar = Number(x.dibayar)
  const sisa = Math.max(0, total - dibayar)
  const kondisi: KondisiBayar = total > 0 && sisa === 0 ? 'lunas' : dibayar > 0 ? 'sebagian' : 'belum'
  const kasbon = Boolean(x.angsuran_kali && x.angsuran_mulai)
  if (kasbon) {
    const jadwal = jadwalAngsuran(total, x.angsuran_kali!, x.angsuran_mulai!, dibayar, hari)
    const berikut = angsuranBerikut(jadwal)
    const tertunggak = jadwal.filter((a) => a.status === 'terlambat')
    const tunggakan = tertunggak.reduce((s, a) => s + a.jumlah - a.terbayar, 0)
    const ditagih = berikut ? berikut.jumlah - berikut.terbayar : 0
    const judul = tertunggak.length > 1
      ? `Angsuran ke-${tertunggak[0].ke}–${tertunggak.at(-1)!.ke}`
      : berikut ? `Angsuran ke-${berikut.ke}` : 'Kasbon'
    return {
      total, dibayar, sisa, kondisi, kasbon, jadwal, berikut,
      jatuhTempo: berikut?.jatuh_tempo ?? null,
      ditagih, tunggakan, tertunggak, terlambat: tunggakan > 0,
      segera: Math.max(ditagih, tunggakan), judul,
    }
  }
  const jatuhTempo = sisa > 0 ? x.jatuh_tempo : null
  const terlambat = Boolean(jatuhTempo && jatuhTempo < hari)
  return {
    total, dibayar, sisa, kondisi, kasbon, jadwal: [], tertunggak: [], jatuhTempo, ditagih: sisa,
    tunggakan: terlambat ? sisa : 0, terlambat, segera: sisa, judul: 'Invoice',
  }
}

/** Selisih hari kalender: positif = tanggal di masa depan */
export function selisihHari(iso: string, dari = hariIni()) {
  return Math.round((Date.parse(iso) - Date.parse(dari)) / 86_400_000)
}

/** "Terlambat 3 hari" / "Hari ini" / "2 hari lagi" */
export function labelTenggat(iso: string, hari = hariIni()): { teks: string; kelas: string } {
  const n = selisihHari(iso, hari)
  if (n < 0) return { teks: `Terlambat ${-n} hari`, kelas: 'label-merah' }
  if (n === 0) return { teks: 'Jatuh tempo hari ini', kelas: 'label-kuning' }
  if (n === 1) return { teks: 'Besok', kelas: 'label-kuning' }
  return { teks: `${n} hari lagi`, kelas: 'label-abu' }
}
