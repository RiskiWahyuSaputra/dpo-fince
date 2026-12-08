import { formatNomor, kapital, tanggalIndo, terbilang } from '../lib/format'
import type { Pengaturan } from '../lib/types'
import { Kertas, StempelTtd, useGambar } from './Kertas'

export type DataKuitansi = {
  nomor: string
  tanggal: string
  nama: string
  jumlah: number
  untuk_pembayaran: string
  catatan: string
  ttd_digital: boolean
}

/** Format kuitansi mengikuti contoh 192/DR-FAT/CRC/X/2026 */
export default function KuitansiDok({ d, set }: { d: DataKuitansi; set: Pengaturan }) {
  const g = useGambar()
  const baris: [string, string, string][] = [
    ['Telah diterima dari', 'Received From', d.nama],
    ['Sejumlah uang', 'Amount Received', d.jumlah ? kapital(terbilang(d.jumlah)) : ''],
    ['Untuk Pembayaran', 'In Payment Of', d.untuk_pembayaran],
    ['Catatan', 'Note', d.catatan],
  ]

  return (
    <Kertas kop={g.kop} kelas="dok-kuitansi">
      <h1 className="kw-judul"><span>KUITANSI/<i>RECEIPT</i></span></h1>
      <p className="kw-nomor"><b>Nomor</b>/<i>Number</i> : <b><i>{d.nomor}</i></b></p>

      <table className="kw-baris">
        <tbody>
          {baris.map(([label, inggris, nilai]) => (
            <tr key={label}>
              <th><b>{label}</b><i>{inggris}</i></th>
              <td className="kw-titik-dua">:</td>
              <td><div className="kw-nilai">{nilai}</div></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="kw-bawah">
        <div className="kw-jumlah">Rp {new Intl.NumberFormat('id-ID').format(d.jumlah || 0)}</div>
        <div className="kw-ttd">
          <div>{set.kota_surat}, {tanggalIndo(d.tanggal)}</div>
          {d.ttd_digital ? <StempelTtd ttd={g.ttd} stempel={g.stempel} /> : <div className="stempel-ttd" />}
          <div className="ttd-nama-garis">{set.penandatangan_nama_kuitansi || set.penandatangan_nama}</div>
          <div>{set.penandatangan_jabatan}</div>
        </div>
      </div>
    </Kertas>
  )
}

export const nomorKuitansi = (urut: number, tanggal: string, set: Pengaturan) =>
  formatNomor(urut, tanggal, set.kode_nomor || 'DR-FAT', 'CRC')
