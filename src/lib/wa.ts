// Pesan WhatsApp siap kirim (tautan wa.me): kirim invoice, pengingat tagihan, dan konfirmasi kuitansi.
// Tanpa nomor, WhatsApp membuka daftar kontak untuk memilih penerima.
import { isEwallet } from './bank'
import { labaVoucher, persen, rupiah, tanggalIndo } from './format'
import type { InfoTagihan } from './tagihan'
import type { Invoice, Kuitansi, Pengaturan } from './types'

/** "0812-3456 7890" / "+62 812..." / "812..." -> "628123457890"; null bila kosong atau tidak masuk akal */
export function nomorWA(s: string | null | undefined): string | null {
  let d = (s ?? '').replace(/\D/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  else if (d.startsWith('8')) d = '62' + d
  return d.length >= 10 && d.length <= 15 ? d : null
}

export const tautanWA = (nomor: string | null | undefined, pesan: string) =>
  `https://wa.me/${nomorWA(nomor) ?? ''}?text=${encodeURIComponent(pesan)}`

const sapa = (x: { sapaan?: string; nama: string }) => `Yth. ${[x.sapaan, x.nama].filter(Boolean).join(' ')},`

function rekening(set: Pengaturan) {
  if (!set.rekening_nomor) return ''
  return `Pembayaran dapat ditransfer ke:\n*${[set.rekening_bank, set.rekening_nomor].filter(Boolean).join(' ')}*${set.rekening_nama ? `\na.n. ${set.rekening_nama}` : ''}`
}

const penutup = (set: Pengaturan) => ['Terima kasih.', set.perusahaan_nama].filter(Boolean).join('\n')
const gabung = (...bagian: (string | false | null | undefined)[]) => bagian.filter(Boolean).join('\n\n')

export function pesanInvoice(inv: Invoice, t: InfoTagihan, set: Pengaturan) {
  const rincian = inv.item.map((it) => `• ${it.deskripsi}: ${rupiah(it.jumlah)}`).join('\n')
  const status = t.dibayar > 0 ? `Sudah dibayar: ${rupiah(t.dibayar)}\nSisa: *${rupiah(t.sisa)}*` : ''
  const tenggat = t.kasbon && t.jadwal.length
    ? `Diangsur ${t.jadwal.length}× per bulan @ ${rupiah(t.jadwal[0].jumlah)}, angsuran pertama ${tanggalIndo(t.jadwal[0].jatuh_tempo)}.`
    : inv.jatuh_tempo && t.sisa > 0 && `Mohon dibayar sebelum *${tanggalIndo(inv.jatuh_tempo)}*.`
  return gabung(
    sapa(inv),
    `Berikut kami sampaikan invoice *${inv.nomor}* tanggal ${tanggalIndo(inv.tanggal)}:\n${rincian}\n*Total: ${rupiah(t.total)}*${status ? `\n${status}` : ''}`,
    tenggat,
    t.sisa > 0 && rekening(set),
    'Dokumen invoice (PDF) kami lampirkan.',
    penutup(set),
  )
}

export function pesanPengingat(inv: Pick<Invoice, 'sapaan' | 'nama' | 'nomor'>, t: InfoTagihan, set: Pengaturan) {
  const tempo = t.jatuhTempo ? `, jatuh tempo *${tanggalIndo(t.jatuhTempo)}*` : ''
  const n = t.tertunggak.length
  const inti = t.kasbon && n > 1
    ? `Kami mengingatkan ${n} angsuran kasbon (${inv.nomor}) yang sudah lewat jatuh tempo, yaitu angsuran ke-${t.tertunggak[0].ke} sampai ke-${t.tertunggak[n - 1].ke} dari ${t.jadwal.length}, dengan total *${rupiah(t.tunggakan)}* (jatuh tempo pertama ${tanggalIndo(t.tertunggak[0].jatuh_tempo)}).`
    : t.kasbon && t.berikut
      ? `Kami mengingatkan angsuran ke-${t.berikut.ke} dari ${t.jadwal.length} kasbon (${inv.nomor}) sebesar *${rupiah(t.ditagih)}*${tempo}.`
      : `Kami mengingatkan tagihan invoice ${inv.nomor} sebesar *${rupiah(t.sisa)}*${tempo}.`
  return gabung(
    sapa(inv),
    [inti, t.kasbon && `Sisa kasbon keseluruhan: ${rupiah(t.sisa)}.`].filter(Boolean).join('\n'),
    rekening(set),
    'Mohon abaikan pesan ini bila sudah melakukan pembayaran.',
    penutup(set),
  )
}

export function pesanKuitansi(k: Kuitansi, set: Pengaturan) {
  return gabung(
    `Yth. ${k.nama},`,
    `Pembayaran sebesar *${rupiah(k.jumlah)}* untuk ${k.untuk_pembayaran} telah kami terima pada ${tanggalIndo(k.tanggal)}.`,
    `Kuitansi nomor *${k.nomor}*${k.nomor_invoice ? ` (invoice ${k.nomor_invoice})` : ''} kami lampirkan sebagai bukti pembayaran.`,
    penutup(set),
  )
}

/** Pemberitahuan ke mitra bahwa saldo voucher sudah ditransfer */
export function pesanTukarVoucher(v: { tanggal: string; nama: string; bank: string; no_rekening: string; jumlah: number; fee: number }) {
  const ewallet = isEwallet(v.bank)
  const fee = labaVoucher(v.jumlah, v.fee)
  return [
    `*TUKAR SALDO VOUCHER*\n${tanggalIndo(v.tanggal).toUpperCase()}`,
    `🏦 ${ewallet ? 'E-wallet' : 'Bank'}: ${v.bank}\nA/N: ${v.nama.toUpperCase()}\n${ewallet ? 'No. HP' : 'No. Rekening'}: ${v.no_rekening}`,
    `💰 Nominal TF: ${rupiah(v.jumlah)}\nAdmin Fee ${persen(v.fee)}: ${rupiah(fee)}`,
    `✅ Total Transfer: ${rupiah(v.jumlah - fee)}`,
  ].join('\n\n')
}
