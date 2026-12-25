import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import GrafikBulanan, { NAMA_BULAN_PANJANG, type BarisBulan, type Seri } from '../components/GrafikBulanan'
import GrafikKategori from '../components/GrafikKategori'
import Ikon, { type NamaIkon } from '../components/Ikon'
import TombolWA from '../components/TombolWA'
import { KartuStat, Kosong } from '../components/ui'
import { useAuth } from '../lib/auth'
import type { Izin } from '../lib/izin'
import { persen, rupiah, tanggalIndo } from '../lib/format'
import { BUKU, DAFTAR_BUKU, warnaKategori, type Buku } from '../lib/pengeluaran'
import { infoTagihan, labelTenggat, selisihHari } from '../lib/tagihan'
import type { Invoice, Pengaturan } from '../lib/types'
import { useData } from '../lib/useData'
import { pesanPengingat } from '../lib/wa'

/** Tagihan yang sudah lewat atau jatuh tempo dalam HARI_KE_DEPAN hari, terdekat dulu */
const HARI_KE_DEPAN = 7
const MAKS_JATUH_TEMPO = 8

function JatuhTempo() {
  const { bisa } = useAuth()
  const { data, error } = useData<Invoice[]>('/invoice')
  const { data: set } = useData<Pengaturan>('/pengaturan')
  const daftar = useMemo(() => (data ?? [])
    .map((x) => ({ x, t: infoTagihan(x) }))
    .filter(({ t }) => t.ditagih > 0 && t.jatuhTempo && selisihHari(t.jatuhTempo) <= HARI_KE_DEPAN)
    .sort((a, b) => a.t.jatuhTempo!.localeCompare(b.t.jatuhTempo!)), [data])
  const terlambat = daftar.filter((d) => d.t.terlambat)
  const totalDitagih = daftar.reduce((s, d) => s + d.t.segera, 0)

  return (
    <section className="panel dashboard-lebar panel-tempo">
      <div className="judul-baris">
        <div>
          <h2 className="judul-panel">Jatuh tempo {HARI_KE_DEPAN} hari ke depan</h2>
          {daftar.length > 0 && <p className="catatan">{daftar.length} tagihan · {rupiah(totalDitagih)}{terlambat.length > 0 && <> · <strong className="teks-merah">{terlambat.length} terlambat</strong></>}</p>}
        </div>
        {terlambat.length > 0 && <Link className="tautan" to="/invoice?status=terlambat">Semua yang terlambat <Ikon nama="panah" /></Link>}
      </div>
      {error && <p className="pesan-error">{error}</p>}
      {data && daftar.length === 0 ? <Kosong>Tidak ada angsuran atau invoice yang jatuh tempo dalam {HARI_KE_DEPAN} hari ke depan.</Kosong> : (
        <ul className="daftar-tempo">
          {daftar.slice(0, MAKS_JATUH_TEMPO).map(({ x, t }) => {
            const tenggat = labelTenggat(t.jatuhTempo!)
            return (
              <li key={x.id} className={t.terlambat ? 'tempo-terlambat' : undefined}>
                <Link className="tempo-isi" to={`/invoice/${x.id}`}>
                  <span className={`daftar-ikon ${t.terlambat ? 'stat-merah' : 'stat-ungu'}`}><Ikon nama="kalender" /></span>
                  <span className="daftar-isi">
                    <strong>{x.sapaan} {x.nama}</strong>
                    <small>{t.kasbon ? `${t.judul} dari ${t.jadwal.length}` : t.judul} · <span className="mono">{x.nomor}</span></small>
                  </span>
                  <span className="daftar-nilai">
                    <strong>{rupiah(t.segera)}</strong>
                    <small>{t.tertunggak.length > 1 ? `sejak ${tanggalIndo(t.jatuhTempo!)}` : tanggalIndo(t.jatuhTempo!)}</small>
                  </span>
                </Link>
                <span className={`${tenggat.kelas} tempo-label`}>{tenggat.teks}</span>
                <span className="tempo-aksi">
                  {set && <TombolWA nomor={x.telepon} pesan={pesanPengingat(x, t, set)} label="Ingatkan" kelas="btn-kecil" />}
                  {bisa('kuitansi.kelola') && <Link className="btn-kecil btn-kecil-utama" to={`/kuitansi/baru?invoice=${x.id}`}><Ikon nama="bayar" />Bayar</Link>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {daftar.length > MAKS_JATUH_TEMPO && <p className="catatan">+{daftar.length - MAKS_JATUH_TEMPO} tagihan lain. <Link className="tautan" to="/invoice?status=belum">Buka daftar invoice</Link></p>}
    </section>
  )
}

type Rekap = {
  tahun: number
  tahun_tersedia: number[]
  ringkasan: {
    jumlah_invoice: number; tagihan: number; dibayar: number; sisa: number; lunas: number; belum_lunas: number
    jumlah_kuitansi: number; diterima: number; kuitansi_lepas: number
    jumlah_voucher: number; laba_voucher: number; saldo_voucher: number; ditransfer_voucher: number
    jumlah_pengeluaran: number; pengeluaran: number; pengeluaran_perlu_cek: number
    jumlah_pengeluaran_lion: number; pengeluaran_lion: number; jumlah_pengeluaran_universal: number; pengeluaran_universal: number; perlu_cek_lion: number; perlu_cek_universal: number
    jumlah_pengeluaran_vacation: number; pengeluaran_vacation: number
  }
  bulanan: (BarisBulan & { jumlah_voucher: number; laba_voucher: number; jumlah_pengeluaran: number; pengeluaran: number; pengeluaran_lion: number; pengeluaran_universal: number; pengeluaran_vacation: number })[]
  pengeluaran_kategori: { buku: Buku; kategori: string; jumlah: number; total: number }[]
  pengeluaran_terbaru: { id: number; buku: Buku; tanggal: string; toko: string; kategori: string; total: number; perlu_cek: boolean }[]
  belum_lunas: { id: number; nomor: string; tanggal: string; sapaan: string; nama: string; lokasi: string; total: number; dibayar: number; sisa: number }[]
  kuitansi_terbaru: { id: number; nomor: string; tanggal: string; nama: string; jumlah: number; untuk_pembayaran: string }[]
  voucher_terbaru: { id: number; tanggal: string; nama: string; bank: string; jumlah: number; admin_fee_persen: number; laba: number }[]
}

const AKSES_CEPAT: { ke: string; ikon: NamaIkon; warna: string; judul: string; ket: string; izin: Izin }[] = [
  { ke: '/invoice/baru', ikon: 'invoice', warna: 'stat-ungu', judul: 'Buat invoice', ket: 'Tagihan ke mitra', izin: 'invoice.kelola' },
  { ke: '/kuitansi/baru', ikon: 'kuitansi', warna: 'stat-biru', judul: 'Buat kuitansi', ket: 'Bukti terima uang', izin: 'kuitansi.kelola' },
  { ke: '/tukar-voucher/baru', ikon: 'voucher', warna: 'stat-hijau', judul: 'Tukar voucher', ket: 'Catat penukaran saldo', izin: 'voucher.kelola' },
  { ke: '/pengeluaran', ikon: 'kamera', warna: 'stat-merah', judul: 'Scan struk', ket: 'Catat pengeluaran dengan AI', izin: 'pengeluaran.kelola' },
]

type BarisRekap = Rekap['bulanan'][number]
const SERI_MASUK: Seri<BarisRekap> = { kunci: 'diterima', label: 'Uang diterima (kuitansi)', pendek: 'Masuk', kelas: 'seri-2' }
const SERI_KELUAR: Seri<BarisRekap>[] = [
  { kunci: 'pengeluaran_lion', label: 'Pengeluaran Lion', pendek: 'Lion', kelas: 'seri-3' },
  { kunci: 'pengeluaran_universal', label: 'Pengeluaran Universal', pendek: 'Universal', kelas: 'seri-4' },
  { kunci: 'pengeluaran_vacation', label: 'Pengeluaran Vacation', pendek: 'Vacation', kelas: 'seri-5' },
]

/** Donat kategori per buku (Lion, Universal, atau Vacation, tidak digabung) */
function KategoriPerBuku({ data, tahun }: { data: Rekap['pengeluaran_kategori']; tahun: number }) {
  const [pilih, setPilih] = useState<Buku>('lion')
  const isi = useMemo(() => {
    const peta = new Map<string, { kategori: string; jumlah: number; total: number }>()
    for (const x of data) {
      if (x.buku !== pilih) continue
      const v = peta.get(x.kategori) ?? { kategori: x.kategori, jumlah: 0, total: 0 }
      peta.set(x.kategori, { ...v, jumlah: v.jumlah + x.jumlah, total: v.total + x.total })
    }
    return [...peta.values()]
  }, [data, pilih])
  return (
    <section className="panel">
      <div className="judul-baris">
        <h2 className="judul-panel">Pengeluaran per kategori {tahun}</h2>
        <div className="saring-status saring-buku" role="group" aria-label="Pilih buku pengeluaran">
          {DAFTAR_BUKU.map((b) => (
            <button key={b} type="button" className="chip" aria-pressed={pilih === b} onClick={() => setPilih(b)}>{BUKU[b].pendek}</button>
          ))}
        </div>
      </div>
      <GrafikKategori data={isi} />
    </section>
  )
}

/** Sel nominal tabel rekap: angka nol dibuat samar, jumlah dokumen kecil di bawahnya */
function SelUang({ n, ket }: { n: number; ket?: string }) {
  return (
    <span className={n ? 'sel-uang' : 'sel-uang nol'}>
      {rupiah(n)}
      {ket && n > 0 && <small>{ket}</small>}
    </span>
  )
}

/** Judul bagian dashboard + tautan ke menunya */
function JudulBagian({ judul, ke, label }: { judul: string; ke: string; label: string }) {
  return (
    <div className="bagian-judul">
      <h2>{judul}</h2>
      <Link className="tautan" to={ke}>{label} <Ikon nama="panah" /></Link>
    </div>
  )
}

export default function DashboardPage() {
  const { pengguna, bisa } = useAuth()
  const lihatInv = bisa('invoice.lihat'), lihatKw = bisa('kuitansi.lihat'), lihatVc = bisa('voucher.lihat'), lihatPg = bisa('pengeluaran.lihat')
  const aksesCepat = AKSES_CEPAT.filter((a) => bisa(a.izin))
  const [tahun, setTahun] = useState(new Date().getFullYear())
  const { data, error } = useData<Rekap>(`/rekap?tahun=${tahun}`)
  const r = data?.ringkasan
  const persenBayar = r && r.tagihan > 0 ? Math.round((r.dibayar / r.tagihan) * 100) : 0

  return (
    <section className="dash">
      <header className="page-head">
        <h1>Dashboard</h1>
        <p>Halo, {pengguna?.nama ?? ''}. Ringkasan {[lihatInv && 'invoice', lihatKw && 'kuitansi', lihatVc && 'tukar voucher', lihatPg && 'pengeluaran'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' dan $1')} tahun {tahun}.</p>
        <label className="field pilih-tahun">
          <span className="sr-only">Tahun</span>
          <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))}>
            {(data?.tahun_tersedia ?? [tahun]).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </header>
      {error && <p className="pesan-error">{error}</p>}

      {aksesCepat.length > 0 && <nav className="akses-cepat" aria-label="Akses cepat" style={{ '--jumlah': aksesCepat.length } as React.CSSProperties}>
        {aksesCepat.map((a) => (
          <Link key={a.ke} to={a.ke} className="akses-kartu">
            <span className={`stat-ikon ${a.warna}`}><Ikon nama={a.ikon} /></span>
            <span><strong>{a.judul}</strong><small>{a.ket}</small></span>
            <Ikon nama="tambah" />
          </Link>
        ))}
      </nav>}

      {(lihatInv || lihatKw) && <section className="bagian-dash" aria-label="Invoice dan kuitansi">
      <JudulBagian judul="Invoice & Kuitansi" ke={lihatInv ? '/invoice' : '/kuitansi'} label={lihatInv ? 'Buka invoice' : 'Buka kuitansi'} />
      <div className="stat-grid">
        <KartuStat ikon="invoice" warna="ungu" label={`Tagihan · ${r?.jumlah_invoice ?? 0} invoice`} nilai={rupiah(r?.tagihan ?? 0)} />
        <KartuStat ikon="cek" warna="hijau" label={`Sudah dibayar · ${persenBayar}%`} nilai={rupiah(r?.dibayar ?? 0)} />
        <KartuStat ikon="jam" warna="merah" label={`Sisa · ${r?.belum_lunas ?? 0} belum lunas`} nilai={rupiah(r?.sisa ?? 0)} />
        <KartuStat ikon="kuitansi" warna="biru" label={`Diterima · ${r?.jumlah_kuitansi ?? 0} kuitansi`} nilai={rupiah(r?.diterima ?? 0)} />
      </div>
      <div className="dashboard-grid">
        {lihatInv && <JatuhTempo />}
        {(lihatInv || lihatKw) && <section className="panel dashboard-lebar">
          <h2 className="judul-panel">Tagihan dan uang diterima per bulan</h2>
          {data && <GrafikBulanan data={data.bulanan} />}
        </section>}
        {lihatInv && <section className="panel">
          <div className="judul-baris">
            <h2 className="judul-panel">Tagihan belum lunas</h2>
            <Link className="tautan" to="/invoice">Semua invoice <Ikon nama="panah" /></Link>
          </div>
          {data?.belum_lunas.length === 0 ? <Kosong>Semua invoice sudah lunas.</Kosong> : (
            <ul className="daftar-ringkas">
              {data?.belum_lunas.map((x) => (
                <li key={x.id}>
                  <Link to={`/invoice/${x.id}`}>
                    <span className="daftar-ikon stat-merah"><Ikon nama="invoice" /></span>
                    <span className="daftar-isi">
                      <strong>{x.sapaan} {x.nama}</strong>
                      <small className="mono">{x.nomor} · {tanggalIndo(x.tanggal)}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.sisa)}</strong>
                      <small>dari {rupiah(x.total)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>}
        {lihatKw && <section className="panel">
          <div className="judul-baris">
            <h2 className="judul-panel">Kuitansi terbaru</h2>
            <Link className="tautan" to="/kuitansi">Semua kuitansi <Ikon nama="panah" /></Link>
          </div>
          {data?.kuitansi_terbaru.length === 0 ? <Kosong>Belum ada kuitansi.</Kosong> : (
            <ul className="daftar-ringkas">
              {data?.kuitansi_terbaru.map((x) => (
                <li key={x.id}>
                  <Link to={`/kuitansi/${x.id}`}>
                    <span className="daftar-ikon stat-biru"><Ikon nama="kuitansi" /></span>
                    <span className="daftar-isi">
                      <strong>{x.nama}</strong>
                      <small>{x.untuk_pembayaran}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.jumlah)}</strong>
                      <small>{tanggalIndo(x.tanggal)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>}
      </div>
      </section>}

      {lihatPg && <section className="bagian-dash" aria-label="Pengeluaran">
      <div className="bagian-judul">
        <h2>Pengeluaran</h2>
        <span className="bagian-tautan">
          <Link className="tautan" to={BUKU.lion.path}>{BUKU.lion.judul} <Ikon nama="panah" /></Link>
          <Link className="tautan" to={BUKU.universal.path}>{BUKU.universal.judul} <Ikon nama="panah" /></Link>
          <Link className="tautan" to={BUKU.vacation.path}>{BUKU.vacation.judul} <Ikon nama="panah" /></Link>
        </span>
      </div>
      <div className="stat-grid">
        <KartuStat ikon="pengeluaran" warna="merah" label={`Lion · ${r?.jumlah_pengeluaran_lion ?? 0} struk`} nilai={rupiah(r?.pengeluaran_lion ?? 0)} />
        <KartuStat ikon="universal" warna="ungu" label={`Universal · ${r?.jumlah_pengeluaran_universal ?? 0} struk`} nilai={rupiah(r?.pengeluaran_universal ?? 0)} />
        <KartuStat ikon="vacation" warna="biru" label={`Vacation · ${r?.jumlah_pengeluaran_vacation ?? 0} catatan`} nilai={rupiah(r?.pengeluaran_vacation ?? 0)} />
        <KartuStat ikon="peringatan" warna="hijau" label={`Perlu dicek · Lion ${r?.perlu_cek_lion ?? 0} · Universal ${r?.perlu_cek_universal ?? 0}`} nilai={`${(r?.perlu_cek_lion ?? 0) + (r?.perlu_cek_universal ?? 0)} struk`} />
      </div>
      <div className="dashboard-grid">
        <section className="panel dashboard-lebar">
          <div className="judul-baris">
            <h2 className="judul-panel">{lihatKw ? 'Uang masuk dan pengeluaran per bulan' : 'Pengeluaran per bulan'}</h2>
            {lihatKw && r && (
              <span className="saldo-per-buku">
                {DAFTAR_BUKU.map((b) => {
                  const sisa = r.diterima - r[`pengeluaran_${b}`]
                  return (
                    <span key={b} className={sisa >= 0 ? 'saldo-bersih plus' : 'saldo-bersih minus'}>
                      Masuk − {BUKU[b].pendek}: <strong>{sisa < 0 ? '−' : ''}{rupiah(Math.abs(sisa))}</strong>
                    </span>
                  )
                })}
              </span>
            )}
          </div>
          {data && <GrafikBulanan data={data.bulanan} seri={lihatKw ? [SERI_MASUK, ...SERI_KELUAR] : SERI_KELUAR}
            judul="Grafik uang masuk dan pengeluaran per bulan" kosong="Belum ada uang masuk atau pengeluaran di tahun ini."
            ket={(b) => (lihatKw ? `${b.jumlah_kuitansi} kuitansi` : '')} />}
        </section>
        {data && <KategoriPerBuku data={data.pengeluaran_kategori} tahun={tahun} />}
        <section className="panel">
          <div className="judul-baris">
            <h2 className="judul-panel">Pengeluaran terbaru</h2>
          </div>
          {data?.pengeluaran_terbaru.length === 0 ? <Kosong>Belum ada pengeluaran.</Kosong> : (
            <ul className="daftar-ringkas">
              {data?.pengeluaran_terbaru.map((x) => (
                <li key={x.id}>
                  <Link to={`${BUKU[x.buku]?.path ?? '/pengeluaran'}/${x.id}`}>
                    <span className={`daftar-ikon ${BUKU[x.buku]?.warna ?? 'stat-merah'}`}><Ikon nama={BUKU[x.buku]?.ikon ?? 'pengeluaran'} /></span>
                    <span className="daftar-isi">
                      <strong>{x.toko}</strong>
                      <small><i className="titik-kategori" style={{ background: warnaKategori(x.kategori) }} />{BUKU[x.buku]?.pendek} · {x.kategori}{x.perlu_cek ? ' · perlu dicek' : ''}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.total)}</strong>
                      <small>{tanggalIndo(x.tanggal)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      </section>}

      {lihatVc && <section className="bagian-dash" aria-label="Tukar voucher">
      <JudulBagian judul="Tukar Voucher" ke="/tukar-voucher" label="Buka tukar voucher" />
      <div className="stat-grid">
        <KartuStat ikon="voucher" warna="ungu" label="Transaksi" nilai={`${r?.jumlah_voucher ?? 0} penukaran`} />
        <KartuStat ikon="dompet" warna="biru" label="Saldo voucher" nilai={rupiah(r?.saldo_voucher ?? 0)} />
        <KartuStat ikon="transfer" warna="merah" label="Ditransfer" nilai={rupiah(r?.ditransfer_voucher ?? 0)} />
        <KartuStat ikon="laba" warna="hijau" label="Laba admin fee" nilai={rupiah(r?.laba_voucher ?? 0)} />
      </div>
      <div className="dashboard-grid">
        <section className="panel dashboard-lebar">
          <div className="judul-baris">
            <h2 className="judul-panel">Tukar voucher terbaru</h2>
            <Link className="tautan" to="/tukar-voucher">Semua tukar voucher <Ikon nama="panah" /></Link>
          </div>
          {data?.voucher_terbaru.length === 0 ? <Kosong>Belum ada tukar voucher.</Kosong> : (
            <ul className="daftar-ringkas daftar-dua-kolom">
              {data?.voucher_terbaru.map((x) => (
                <li key={x.id}>
                  <Link to="/tukar-voucher">
                    <span className="daftar-ikon stat-hijau"><Ikon nama="voucher" /></span>
                    <span className="daftar-isi">
                      <strong>{x.nama}</strong>
                      <small>{x.bank} · {tanggalIndo(x.tanggal)}</small>
                    </span>
                    <span className="daftar-nilai">
                      <strong>{rupiah(x.jumlah)}</strong>
                      <small className="teks-laba">laba {rupiah(x.laba)} · {persen(x.admin_fee_persen)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      </section>}

      <div className="dashboard-grid">
        <section className="panel dashboard-lebar">
          <h2 className="judul-panel">Rekap bulanan {tahun}</h2>
          <p className="ket-panel">Ringkasan per bulan dari semua menu. Bulan tanpa transaksi dibuat samar.</p>
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu tabel-rekap">
              <thead>
                <tr>
                  <th>Bulan</th>
                  {lihatInv && <th className="angka">Tagihan</th>}
                  {lihatKw && <th className="angka">Uang diterima</th>}
                  {lihatVc && <th className="angka">Laba voucher</th>}
                  {lihatPg && <><th className="angka">Pengeluaran<br />Lion</th><th className="angka">Pengeluaran<br />Universal</th><th className="angka">Pengeluaran<br />Vacation</th></>}
                </tr>
              </thead>
              <tbody>
                {data?.bulanan.map((b) => (
                  <tr key={b.bulan} className={b.jumlah_invoice + b.jumlah_kuitansi + b.jumlah_voucher + b.jumlah_pengeluaran === 0 ? 'baris-kosong' : undefined}>
                    <td className="kartu-judul">{NAMA_BULAN_PANJANG[b.bulan - 1]}</td>
                    {lihatInv && <td className="angka" data-label="Tagihan"><SelUang n={b.tagihan} ket={`${b.jumlah_invoice} invoice`} /></td>}
                    {lihatKw && <td className="angka" data-label="Uang diterima"><SelUang n={b.diterima} ket={`${b.jumlah_kuitansi} kuitansi`} /></td>}
                    {lihatVc && <td className="angka" data-label="Laba voucher"><SelUang n={b.laba_voucher} ket={`${b.jumlah_voucher} penukaran`} /></td>}
                    {lihatPg && <><td className="angka" data-label="Pengeluaran Lion"><SelUang n={b.pengeluaran_lion} /></td>
                    <td className="angka" data-label="Pengeluaran Universal"><SelUang n={b.pengeluaran_universal} /></td>
                    <td className="angka" data-label="Pengeluaran Vacation"><SelUang n={b.pengeluaran_vacation} /></td></>}
                  </tr>
                ))}
              </tbody>
              {r && (
                <tfoot>
                  <tr>
                    <td className="baris-total">Total {tahun}</td>
                    {lihatInv && <td className="angka" data-label="Tagihan"><SelUang n={r.tagihan} ket={`${r.jumlah_invoice} invoice`} /></td>}
                    {lihatKw && <td className="angka" data-label="Uang diterima"><SelUang n={r.diterima} ket={`${r.jumlah_kuitansi} kuitansi`} /></td>}
                    {lihatVc && <td className="angka" data-label="Laba voucher"><SelUang n={r.laba_voucher} ket={`${r.jumlah_voucher} penukaran`} /></td>}
                    {lihatPg && <><td className="angka" data-label="Pengeluaran Lion"><SelUang n={r.pengeluaran_lion} ket={`${r.jumlah_pengeluaran_lion} struk`} /></td>
                    <td className="angka" data-label="Pengeluaran Universal"><SelUang n={r.pengeluaran_universal} ket={`${r.jumlah_pengeluaran_universal} struk`} /></td>
                    <td className="angka" data-label="Pengeluaran Vacation"><SelUang n={r.pengeluaran_vacation} ket={`${r.jumlah_pengeluaran_vacation} catatan`} /></td></>}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {r && r.kuitansi_lepas > 0 && <p className="catatan">{r.kuitansi_lepas} kuitansi tidak terkait invoice; uangnya ikut dihitung di "Uang diterima" tapi tidak mengurangi sisa tagihan.</p>}
        </section>
      </div>
    </section>
  )
}
