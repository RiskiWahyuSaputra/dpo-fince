import { labaVoucher, persen, rupiah } from '../lib/format'

/** Rincian hitungan: saldo, laba admin fee, dan uang yang ditransfer */
export default function RincianVoucher({ jumlah, fee, nama }: { jumlah: number; fee: number; nama: string }) {
  const laba = labaVoucher(jumlah, fee)
  return (
    <dl className="rincian-voucher">
      <div><dt>Saldo voucher</dt><dd>{rupiah(jumlah)}</dd></div>
      <div><dt>Laba admin fee {persen(fee)}</dt><dd className="laba">{rupiah(laba)}</dd></div>
      <div className="total"><dt>Ditransfer ke {nama || 'penukar'}</dt><dd>{rupiah(jumlah - laba)}</dd></div>
    </dl>
  )
}
