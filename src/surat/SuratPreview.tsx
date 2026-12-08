import { tanggalIndo } from '../lib/format'
import type { DataSurat, TemplateSurat } from './types'

export default function SuratPreview({ data, template }: { data: DataSurat; template: TemplateSurat }) {
  const { kop, penerima, ttd } = data
  return (
    <article className="kertas" aria-label="Pratinjau surat">
      <header className="kop">
        <div className="kop-nama">{kop.nama || 'NAMA PERUSAHAAN'}</div>
        <div>{kop.alamat}</div>
        <div>{kop.kontak}</div>
      </header>

      <div className="surat-meta">
        <table className="surat-tabel">
          <tbody>
            <tr><td>Nomor</td><td>:</td><td>{data.nomor}</td></tr>
            <tr><td>Lampiran</td><td>:</td><td>{data.lampiran || '-'}</td></tr>
            <tr><td>Perihal</td><td>:</td><td><strong>{data.perihal}</strong></td></tr>
          </tbody>
        </table>
        <div className="surat-tanggal">
          {data.tempat}
          {data.tempat && data.tanggal ? ', ' : ''}
          {tanggalIndo(data.tanggal)}
        </div>
      </div>

      <div className="surat-penerima">
        <div>Kepada Yth.</div>
        <div><strong>{penerima.nama || '…'}</strong></div>
        {penerima.jabatan && <div>{penerima.jabatan}</div>}
        {penerima.instansi && <div>{penerima.instansi}</div>}
        {penerima.alamat && <div>{penerima.alamat}</div>}
        <div>di Tempat</div>
      </div>

      <div className="surat-isi">{template.body(data.isi, data)}</div>

      <div className="surat-ttd">
        <div>Hormat kami,</div>
        <div>{ttd.jabatan}</div>
        <div className="ttd-ruang" />
        <div className="ttd-nama">{ttd.nama || '…'}</div>
      </div>
    </article>
  )
}
