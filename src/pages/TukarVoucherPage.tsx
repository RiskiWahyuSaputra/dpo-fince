import { useState } from 'react'
import { Link } from 'react-router-dom'
import DetailVoucher from '../components/DetailVoucher'
import DialogEkspor from '../components/DialogEkspor'
import Ikon from '../components/Ikon'
import Paginasi from '../components/Paginasi'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { ADMIN_FEE_VOUCHER, persen, rupiah, tanggalIndo } from '../lib/format'
import type { TukarVoucher } from '../lib/types'
import { useNotifikasi } from '../lib/notifikasi'
import { usePaginasi } from '../lib/paginasi'
import { useData } from '../lib/useData'

export default function TukarVoucherPage() {
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error, muat } = useData<TukarVoucher[]>(`/tukar-voucher?${q}`)
  const [gagal, setGagal] = useState('')
  const { beritahu, konfirmasi } = useNotifikasi()
  const [dilihat, setDilihat] = useState<TukarVoucher | null>(null)
  const pag = usePaginasi(data, q)

  const hapus = async (x: TukarVoucher) => {
    setDilihat(null)
    const ya = await konfirmasi({ judul: 'Hapus tukar voucher?', pesan: <>Data <strong>{x.nama}</strong> sebesar {rupiah(x.jumlah)} akan dihapus dan tidak bisa dikembalikan.</> })
    if (!ya) return
    setGagal('')
    try {
      await api.del(`/tukar-voucher/${x.id}`)
      beritahu('Tukar voucher dihapus', `${x.nama} · ${rupiah(x.jumlah)}`)
      await muat()
    } catch (e) { setGagal((e as Error).message) }
  }

  const jml = (k: 'jumlah' | 'laba' | 'dibayarkan', daftar = data ?? []) => daftar.reduce((s, x) => s + Number(x[k]), 0)
  const perFee = ADMIN_FEE_VOUCHER.map((d) => {
    const baris = data?.filter((x) => Number(x.admin_fee_persen) === d) ?? []
    return { d, n: baris.length, laba: jml('laba', baris) }
  }).filter((x) => x.n > 0)

  return (
    <section>
      <header className="page-head">
        <h1>Tukar Saldo Voucher</h1>
        <p>Saldo voucher ditukar uang dipotong admin fee. Admin fee dicatat sebagai laba.</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu="/tukar-voucher" judul="rekap tukar voucher" bulanAwal={bulan} />
          <Link to="/tukar-voucher/baru" className="btn-utama"><Ikon nama="tambah" />Tambah tukar voucher</Link>
        </div>
      </header>

      <div className="stat-grid">
        <KartuStat ikon="voucher" warna="ungu" label={`Saldo voucher · ${data?.length ?? 0} transaksi`} nilai={rupiah(jml('jumlah'))} />
        <KartuStat ikon="dompet" warna="biru" label="Ditransfer" nilai={rupiah(jml('dibayarkan'))} />
        <KartuStat ikon="laba" warna="hijau" label="Total laba admin fee" nilai={rupiah(jml('laba'))} />
      </div>

      <div className="panel panel-daftar">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / bank / rekening"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <div className="ringkas">Laba <strong>{rupiah(jml('laba'))}</strong></div>
        </div>
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data?.length === 0 ? <Kosong>{bulan || cari ? 'Tidak ada data yang cocok dengan filter.' : 'Belum ada tukar voucher. Klik “Tambah tukar voucher” untuk mencatat yang pertama.'}</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead>
                <tr><th>Nama</th><th>Tanggal</th><th>Rekening</th><th className="angka">Saldo</th><th className="angka">Admin fee</th><th className="angka">Laba</th><th className="angka">Ditransfer</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr>
              </thead>
              <tbody>
                {pag.isi.map((x) => (
                  <tr key={x.id}>
                    <td className="kartu-judul"><span><button type="button" className="tautan tombol-tautan nama-kartu" onClick={() => setDilihat(x)}>{x.nama}</button>{x.catatan && <div className="sub">{x.catatan}</div>}</span></td>
                    <td className="nowrap" data-label="Tanggal">{tanggalIndo(x.tanggal)}</td>
                    <td data-label="Rekening"><span>{x.bank}<div className="sub mono">{x.no_rekening}</div></span></td>
                    <td className="angka" data-label="Saldo">{rupiah(x.jumlah)}</td>
                    <td className="angka" data-label="Admin fee">{persen(Number(x.admin_fee_persen))}</td>
                    <td className="angka" data-label="Laba">{rupiah(x.laba)}</td>
                    <td className="angka" data-label="Ditransfer">{rupiah(x.dibayarkan)}</td>
                    <td className="kolom-aksi"><AksiBaris dasar={`/tukar-voucher/${x.id}`} nama={`tukar voucher ${x.nama}`} onHapus={() => hapus(x)} onLihat={() => setDilihat(x)} /></td>
                  </tr>
                ))}
              </tbody>
              {data && data.length > 0 && (
                <tfoot>
                  <tr>
                    <td className="baris-total" colSpan={3}>Total {data.length} transaksi</td>
                    <td className="angka" data-label="Saldo">{rupiah(jml('jumlah'))}</td>
                    <td className="sembunyi-kartu" />
                    <td className="angka" data-label="Laba">{rupiah(jml('laba'))}</td>
                    <td className="angka" data-label="Ditransfer">{rupiah(jml('dibayarkan'))}</td>
                    <td className="sembunyi-kartu" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        <Paginasi p={pag} satuan="transaksi" />
        {perFee.length > 0 && (
          <p className="catatan">Laba per admin fee: {perFee.map((x) => `${persen(x.d)} · ${x.n} transaksi · ${rupiah(x.laba)}`).join(' — ')}</p>
        )}
      </div>
      <DetailVoucher v={dilihat} onTutup={() => setDilihat(null)} onHapus={hapus} />
    </section>
  )
}
