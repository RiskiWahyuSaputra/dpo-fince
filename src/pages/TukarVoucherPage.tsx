import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DetailVoucher from '../components/DetailVoucher'
import DialogEkspor from '../components/DialogEkspor'
import Ikon from '../components/Ikon'
import Paginasi from '../components/Paginasi'
import TombolSalin from '../components/TombolSalin'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ADMIN_FEE_VOUCHER, persen, rupiah, tanggalPendek } from '../lib/format'
import type { TukarVoucher } from '../lib/types'
import { useNotifikasi } from '../lib/notifikasi'
import { usePaginasi } from '../lib/paginasi'
import { useData } from '../lib/useData'

type Tampilan = 'transaksi' | 'penukar'
type Rekening = { bank: string; no_rekening: string }
type Penukar = {
  kunci: string; nama: string; rekening: Rekening[]; kali: number; terakhir: string
  jumlah: number; laba: number; dibayarkan: number
}

const normal = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

/** Ringkasan per penukar (nama tanpa beda huruf besar/kecil); rekening yang pernah dipakai, terbaru dulu */
function kelompokkan(data: TukarVoucher[]): Penukar[] {
  const peta = new Map<string, Penukar>()
  for (const x of data) {
    const kunci = normal(x.nama)
    const g = peta.get(kunci) ?? { kunci, nama: x.nama.trim(), rekening: [], kali: 0, terakhir: x.tanggal, jumlah: 0, laba: 0, dibayarkan: 0 }
    g.kali++
    g.jumlah += Number(x.jumlah)
    g.laba += Number(x.laba)
    g.dibayarkan += Number(x.dibayarkan)
    if (x.tanggal > g.terakhir) g.terakhir = x.tanggal
    if (!g.rekening.some((r) => r.no_rekening === x.no_rekening && r.bank === x.bank)) g.rekening.push({ bank: x.bank, no_rekening: x.no_rekening })
    peta.set(kunci, g)
  }
  return [...peta.values()].sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama))
}

export default function TukarVoucherPage() {
  const { bisa } = useAuth()
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const [bank, setBank] = useState('')
  const [tampilan, setTampilan] = useState<Tampilan>('transaksi')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error, muat } = useData<TukarVoucher[]>(`/tukar-voucher?${q}`)
  const [gagal, setGagal] = useState('')
  const { beritahu, konfirmasi } = useNotifikasi()
  const [dilihat, setDilihat] = useState<TukarVoucher | null>(null)

  // Bank yang ada di data (untuk pilihan saring), urut dari yang paling sering dipakai
  const daftarBank = useMemo(() => {
    const n = new Map<string, number>()
    for (const x of data ?? []) n.set(x.bank, (n.get(x.bank) ?? 0) + 1)
    return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [data])
  const daftar = useMemo(() => (data ?? []).filter((x) => !bank || x.bank === bank), [data, bank])
  const penukar = useMemo(() => kelompokkan(daftar), [daftar])
  const kunciPag = `${q}|${bank}|${tampilan}`
  const pag = usePaginasi(data ? daftar : null, kunciPag)
  const pagPenukar = usePaginasi(data ? penukar : null, kunciPag)

  const hapus = async (x: TukarVoucher) => {
    setDilihat(null)
    const ya = await konfirmasi({ judul: 'Hapus tukar voucher?', pesan: <>Data <strong>{x.nama}</strong> sebesar {rupiah(x.jumlah)} akan dipindah ke tempat sampah dan masih bisa dipulihkan admin selama 30 hari.</> })
    if (!ya) return
    setGagal('')
    try {
      await api.del(`/tukar-voucher/${x.id}`)
      beritahu('Tukar voucher dihapus', `${x.nama} · ${rupiah(x.jumlah)}`)
      await muat()
    } catch (e) { setGagal((e as Error).message) }
  }

  const jml = (k: 'jumlah' | 'laba' | 'dibayarkan', baris = daftar) => baris.reduce((s, x) => s + Number(x[k]), 0)
  const perFee = ADMIN_FEE_VOUCHER.map((d) => {
    const baris = daftar.filter((x) => Number(x.admin_fee_persen) === d)
    return { d, n: baris.length, laba: jml('laba', baris) }
  }).filter((x) => x.n > 0)
  const lihatTransaksi = (p: Penukar) => { setCari(p.nama); setTampilan('transaksi') }
  const adaFilter = bulan || cari || bank

  return (
    <section>
      <header className="page-head">
        <h1>Tukar Saldo Voucher</h1>
        <p>Saldo voucher ditukar uang dipotong admin fee. Admin fee dicatat sebagai laba.</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu="/tukar-voucher" judul="rekap tukar voucher" bulanAwal={bulan} />
          {bisa('voucher.kelola') && <Link to="/tukar-voucher/baru" className="btn-utama"><Ikon nama="tambah" />Tambah tukar voucher</Link>}
        </div>
      </header>

      <div className="stat-grid">
        <KartuStat ikon="voucher" warna="ungu" label={`Saldo voucher · ${daftar.length} transaksi`} nilai={rupiah(jml('jumlah'))} />
        <KartuStat ikon="dompet" warna="biru" label="Ditransfer" nilai={rupiah(jml('dibayarkan'))} />
        <KartuStat ikon="laba" warna="hijau" label="Total laba admin fee" nilai={rupiah(jml('laba'))} />
        <KartuStat ikon="orang" warna="merah" label="Penukar" nilai={`${penukar.length} orang`} />
      </div>

      <div className="panel panel-daftar">
        <div className="form-baris form-baris-voucher">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / bank / e-wallet / nomor"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <Field label="Bank / e-wallet">
            <select value={bank} onChange={(e) => setBank(e.target.value)}>
              <option value="">Semua bank & e-wallet</option>
              {daftarBank.map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}
              {bank && !daftarBank.some(([b]) => b === bank) && <option value={bank}>{bank} (0)</option>}
            </select>
          </Field>
          <div className="ringkas">Laba <strong>{rupiah(jml('laba'))}</strong></div>
        </div>
        <div className="saring-status" role="group" aria-label="Tampilan">
          <button type="button" className="chip" aria-pressed={tampilan === 'transaksi'} onClick={() => setTampilan('transaksi')}>
            Per transaksi<span className="chip-jumlah">{daftar.length}</span>
          </button>
          <button type="button" className="chip" aria-pressed={tampilan === 'penukar'} onClick={() => setTampilan('penukar')}>
            Per penukar<span className="chip-jumlah">{penukar.length}</span>
          </button>
        </div>
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data && daftar.length === 0 ? <Kosong>{adaFilter ? 'Tidak ada data yang cocok dengan filter.' : 'Belum ada tukar voucher. Klik “Tambah tukar voucher” untuk mencatat yang pertama.'}</Kosong>
          : tampilan === 'transaksi' ? (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu tabel-invoice">
              <thead>
                <tr><th>Nama</th><th>Tanggal</th><th>Tujuan transfer</th><th className="angka">Saldo</th><th className="angka">Laba</th><th className="angka">Ditransfer</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr>
              </thead>
              <tbody>
                {pag.isi.map((x) => (
                  <tr key={x.id}>
                    <td className="kartu-judul"><span><button type="button" className="tautan tombol-tautan nama-kartu" onClick={() => setDilihat(x)}>{x.nama}</button>{x.catatan && <div className="sub">{x.catatan}</div>}</span></td>
                    <td className="nowrap" data-label="Tanggal">{tanggalPendek(x.tanggal)}</td>
                    <td data-label="Tujuan transfer"><span>{x.bank}<div className="sub mono salin-sebaris">{x.no_rekening}<TombolSalin teks={x.no_rekening} label="Nomor tujuan" /></div></span></td>
                    <td className="angka" data-label="Saldo">{rupiah(x.jumlah)}</td>
                    <td className="angka" data-label="Laba"><span>{rupiah(x.laba)}<div className="sub">fee {persen(Number(x.admin_fee_persen))}</div></span></td>
                    <td className="angka" data-label="Ditransfer">{rupiah(x.dibayarkan)}</td>
                    <td className="kolom-aksi"><AksiBaris dasar={`/tukar-voucher/${x.id}`} nama={`tukar voucher ${x.nama}`} jenis="voucher" onHapus={() => hapus(x)} onLihat={() => setDilihat(x)} /></td>
                  </tr>
                ))}
              </tbody>
              {daftar.length > 0 && (
                <tfoot>
                  <tr>
                    <td className="baris-total" colSpan={3}>Total {daftar.length} transaksi</td>
                    <td className="angka" data-label="Saldo">{rupiah(jml('jumlah'))}</td>
                    <td className="angka" data-label="Laba">{rupiah(jml('laba'))}</td>
                    <td className="angka" data-label="Ditransfer">{rupiah(jml('dibayarkan'))}</td>
                    <td className="sembunyi-kartu" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        ) : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu tabel-penukar">
              <thead>
                <tr><th>Penukar</th><th>Tujuan transfer</th><th className="angka">Saldo</th><th className="angka">Laba</th><th className="angka">Ditransfer</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr>
              </thead>
              <tbody>
                {pagPenukar.isi.map((p) => (
                  <tr key={p.kunci}>
                    <td className="kartu-judul">
                      <span className="penerima-nama">
                        <span className="avatar-kecil" aria-hidden="true">{p.nama.charAt(0).toUpperCase()}</span>
                        <span>{p.nama}<div className="sub">{p.kali}× · terakhir {tanggalPendek(p.terakhir)}</div></span>
                      </span>
                    </td>
                    <td data-label="Tujuan transfer">
                      <span className="daftar-rekening">
                        {p.rekening.map((r) => (
                          <span key={`${r.bank}-${r.no_rekening}`}>{r.bank}<span className="sub mono salin-sebaris">{r.no_rekening}<TombolSalin teks={r.no_rekening} label="Nomor tujuan" /></span></span>
                        ))}
                      </span>
                    </td>
                    <td className="angka" data-label="Saldo"><strong>{rupiah(p.jumlah)}</strong></td>
                    <td className="angka teks-laba" data-label="Laba">{rupiah(p.laba)}</td>
                    <td className="angka" data-label="Ditransfer">{rupiah(p.dibayarkan)}</td>
                    <td className="kolom-aksi">
                      <button type="button" className="tombol-rincian" onClick={() => lihatTransaksi(p)}>
                        <span>Transaksi</span><Ikon nama="panah" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="baris-total" colSpan={2}>Total {penukar.length} penukar · {daftar.length} transaksi</td>
                  <td className="angka" data-label="Saldo">{rupiah(jml('jumlah'))}</td>
                  <td className="angka" data-label="Laba">{rupiah(jml('laba'))}</td>
                  <td className="angka" data-label="Ditransfer">{rupiah(jml('dibayarkan'))}</td>
                  <td className="sembunyi-kartu" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {tampilan === 'transaksi' ? <Paginasi p={pag} satuan="transaksi" /> : <Paginasi p={pagPenukar} satuan="penukar" />}
        {perFee.length > 0 && (
          <p className="catatan">Laba per admin fee: {perFee.map((x) => `${persen(x.d)} · ${x.n} transaksi · ${rupiah(x.laba)}`).join(' — ')}</p>
        )}
      </div>
      <DetailVoucher v={dilihat} onTutup={() => setDilihat(null)} onHapus={hapus} />
    </section>
  )
}
