import { jadwalAngsuran } from '../lib/angsuran'
import { formatNomor, nominal, tanggalIndo } from '../lib/format'
import type { InvoiceItem, Pengaturan } from '../lib/types'
import { Kertas, StempelTtd, useGambar } from './Kertas'

export type DataInvoice = {
  nomor: string
  tanggal: string
  jatuh_tempo: string | null
  sapaan: string
  nama: string
  alamat: string
  ttd_digital: boolean
  item: InvoiceItem[]
  angsuran_kali?: number | null
  angsuran_mulai?: string | null
}

/** Format invoice mengikuti contoh PDF invoice perusahaan */
export default function InvoiceDok({ d, set }: { d: DataInvoice; set: Pengaturan }) {
  const g = useGambar()
  const total = d.item.reduce((s, it) => s + (Number(it.jumlah) || 0), 0)
  const jadwal = d.angsuran_kali && d.angsuran_mulai ? jadwalAngsuran(total, d.angsuran_kali, d.angsuran_mulai) : []
  const kontak = [
    set.email_finance && <>email: <b>{set.email_finance}</b></>,
    set.wa_finance && <>WhatsApp: {set.wa_finance}</>,
  ].filter(Boolean)

  return (
    <Kertas kop={g.kop} kelas="dok-invoice" set={set}>
      <h1 className="inv-judul">INVOICE</h1>
      <p className="inv-meta"><b>No:</b> {d.nomor}</p>
      <p className="inv-meta"><b>Tanggal:</b> {tanggalIndo(d.tanggal)}</p>

      <table className="inv-pihak">
        <tbody>
          <tr>
            <td>
              <b>Kepada Yth:</b>
              <div>{d.sapaan && `${d.sapaan} `}<b>{d.nama}</b></div>
              <div className="inv-alamat">{d.alamat}</div>
            </td>
            <td>
              <b>Dari:</b>
              <div>{set.perusahaan_nama}</div>
              <div className="inv-alamat">{set.perusahaan_alamat}</div>
            </td>
          </tr>
        </tbody>
      </table>

      <table className="inv-item">
        <colgroup><col /><col className="inv-kol-jumlah" /><col className="inv-kol-ket" /></colgroup>
        <thead><tr><th>Deskripsi</th><th>Jumlah (Rp)</th><th>Keterangan</th></tr></thead>
        <tbody>
          {d.item.map((it, i) => (
            <tr key={i}>
              <td className="inv-deskripsi">{it.deskripsi}</td>
              <td className="inv-angka">{it.jumlah ? nominal(it.jumlah) : ''}</td>
              <td>{it.keterangan}</td>
            </tr>
          ))}
          <tr className="inv-baris-kosong"><td /><td /><td /></tr>
        </tbody>
        <tfoot><tr><th>TOTAL</th><th className="inv-angka">{nominal(total)}</th><th /></tr></tfoot>
      </table>

      {jadwal.length > 0 ? (
        <>
          <p className="inv-p">
            Tagihan ini dibayar dengan <b>{jadwal.length} kali angsuran</b> setiap bulan, mulai <b>{tanggalIndo(jadwal[0].jatuh_tempo)}</b>
            {jadwal.length > 12 && <> sampai <b>{tanggalIndo(jadwal[jadwal.length - 1].jatuh_tempo)}</b>, sebesar <b>Rp{nominal(jadwal[0].jumlah)}</b> per angsuran</>}.
          </p>
          {jadwal.length <= 12 && (
            <table className="inv-angsuran">
              <thead><tr><th>Angsuran</th><th>Jatuh tempo</th><th>Jumlah (Rp)</th></tr></thead>
              <tbody>
                {jadwal.map((a) => (
                  <tr key={a.ke}><td>Ke-{a.ke}</td><td>{tanggalIndo(a.jatuh_tempo)}</td><td className="inv-angka">{nominal(a.jumlah)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="inv-p">Pembayaran angsuran ditransfer ke rekening berikut:</p>
        </>
      ) : (
        <p className="inv-p">
          Silakan lakukan pembayaran{d.jatuh_tempo && <> sebelum <b>{tanggalIndo(d.jatuh_tempo)}</b></>} ke rekening berikut:
        </p>
      )}
      <ul className="inv-rekening">
        <li>
          <b>{set.rekening_bank}</b>
          <div>No. Rekening: <b>{set.rekening_nomor}</b></div>
          <div>a.n. <b>{set.rekening_nama}</b></div>
        </li>
      </ul>
      <p className="inv-p">
        Harap transfer sesuai dengan jumlah yang tertera dan <b>segera kirimkan bukti transfer</b>
        {kontak.length > 0 && <> ke {kontak.map((k, i) => <span key={i}>{i > 0 && ' atau '}{k}</span>)}</>}.
      </p>

      <div className="inv-ttd">
        <div>{set.kota_surat}, {tanggalIndo(d.tanggal)}</div>
        {d.ttd_digital ? <StempelTtd ttd={g.ttd} stempel={g.stempel} /> : <div className="stempel-ttd" />}
        <div className="ttd-nama-garis">{set.penandatangan_nama}</div>
        <div>{set.penandatangan_jabatan}</div>
      </div>
      {set.kode_formulir_invoice && <div className="inv-kode">{set.kode_formulir_invoice}</div>}
    </Kertas>
  )
}

export const nomorInvoice = (urut: number, tanggal: string) => formatNomor(urut, tanggal, 'INV')
