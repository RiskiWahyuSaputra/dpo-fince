import { angka, rupiah, tanggalIndo, terbilang } from '../lib/format'
import type { TemplateSurat } from './types'

function Nominal({ nilai }: { nilai: string }) {
  const n = angka(nilai)
  return (
    <>
      <strong>{rupiah(n)}</strong> (<em>{terbilang(n)}</em>)
    </>
  )
}

function Tabel({ baris }: { baris: [string, React.ReactNode][] }) {
  return (
    <table className="surat-tabel">
      <tbody>
        {baris.map(([k, v]) => (
          <tr key={k}>
            <td>{k}</td>
            <td>:</td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export const templates: TemplateSurat[] = [
  {
    id: 'permohonan-pembayaran',
    nama: 'Permohonan Pembayaran',
    kode: 'SPP',
    perihal: 'Permohonan Pembayaran',
    fields: [
      { key: 'pekerjaan', label: 'Untuk pekerjaan / pengadaan', type: 'text', placeholder: 'Pengadaan ATK kuartal IV' },
      { key: 'dasar', label: 'Dasar (kontrak/PO)', type: 'text', placeholder: 'PO No. 045/PO/XI/2026' },
      { key: 'nominal', label: 'Nominal', type: 'uang' },
      { key: 'bank', label: 'Bank', type: 'text' },
      { key: 'rekening', label: 'Nomor rekening', type: 'text' },
      { key: 'atasNama', label: 'Atas nama rekening', type: 'text' },
    ],
    contoh: {
      pekerjaan: 'Pengadaan alat tulis kantor kuartal IV',
      dasar: 'PO No. 045/PO/XI/2026',
      nominal: '12500000',
      bank: 'Bank Mandiri',
      rekening: '123-00-4567890-1',
      atasNama: 'CV Sinar Abadi',
    },
    body: (isi) => (
      <>
        <p>Dengan hormat,</p>
        <p>
          Sehubungan dengan telah selesainya {isi.pekerjaan || '…'} berdasarkan {isi.dasar || '…'}, bersama ini kami
          mengajukan permohonan pembayaran sebesar <Nominal nilai={isi.nominal} />.
        </p>
        <p>Pembayaran mohon ditransfer ke rekening berikut:</p>
        <Tabel
          baris={[
            ['Bank', isi.bank],
            ['Nomor rekening', isi.rekening],
            ['Atas nama', isi.atasNama],
          ]}
        />
        <p>Demikian permohonan ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.</p>
      </>
    ),
  },
  {
    id: 'penagihan',
    nama: 'Penagihan (Invoice)',
    kode: 'TAG',
    perihal: 'Tagihan Pembayaran',
    fields: [
      { key: 'noInvoice', label: 'Nomor invoice', type: 'text' },
      { key: 'tglInvoice', label: 'Tanggal invoice', type: 'date' },
      { key: 'uraian', label: 'Uraian tagihan', type: 'textarea' },
      { key: 'nominal', label: 'Jumlah tagihan', type: 'uang' },
      { key: 'jatuhTempo', label: 'Jatuh tempo', type: 'date' },
      { key: 'rekening', label: 'Rekening tujuan', type: 'text', placeholder: 'BCA 1234567890 a.n. PT ...' },
    ],
    contoh: {
      noInvoice: 'INV/2026/12/018',
      tglInvoice: '2026-12-01',
      uraian: 'Jasa konsultasi keuangan periode November 2026',
      nominal: '7750000',
      jatuhTempo: '2026-12-15',
      rekening: 'BCA 1234567890 a.n. PT Dana Prima',
    },
    body: (isi) => (
      <>
        <p>Dengan hormat,</p>
        <p>Bersama surat ini kami sampaikan tagihan atas pekerjaan yang telah kami selesaikan dengan rincian:</p>
        <Tabel
          baris={[
            ['Nomor invoice', isi.noInvoice],
            ['Tanggal invoice', tanggalIndo(isi.tglInvoice)],
            ['Uraian', isi.uraian],
            ['Jumlah', <Nominal key="n" nilai={isi.nominal} />],
            ['Jatuh tempo', tanggalIndo(isi.jatuhTempo)],
          ]}
        />
        <p>
          Kami mohon pembayaran dapat dilakukan paling lambat tanggal {tanggalIndo(isi.jatuhTempo) || '…'} ke rekening{' '}
          {isi.rekening || '…'}.
        </p>
        <p>Apabila pembayaran telah dilakukan, mohon abaikan surat ini. Terima kasih atas kerja samanya.</p>
      </>
    ),
  },
  {
    id: 'keterangan-lunas',
    nama: 'Keterangan Lunas',
    kode: 'SKL',
    perihal: 'Surat Keterangan Lunas',
    fields: [
      { key: 'pihak', label: 'Nama pihak yang melunasi', type: 'text' },
      { key: 'kewajiban', label: 'Kewajiban yang dilunasi', type: 'textarea' },
      { key: 'nominal', label: 'Total pelunasan', type: 'uang' },
      { key: 'tglLunas', label: 'Tanggal lunas', type: 'date' },
    ],
    contoh: {
      pihak: 'PT Karya Mandiri',
      kewajiban: 'Pembayaran sewa gedung periode Januari s.d. Desember 2026',
      nominal: '96000000',
      tglLunas: '2026-12-05',
    },
    body: (isi, data) => (
      <>
        <p>Yang bertanda tangan di bawah ini menerangkan bahwa:</p>
        <Tabel baris={[['Nama', isi.pihak], ['Kewajiban', isi.kewajiban]]} />
        <p>
          telah melunasi seluruh kewajiban tersebut sebesar <Nominal nilai={isi.nominal} /> pada tanggal{' '}
          {tanggalIndo(isi.tglLunas) || '…'}, sehingga tidak ada lagi sisa kewajiban kepada {data.kop.nama || '…'}.
        </p>
        <p>Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.</p>
      </>
    ),
  },
]
