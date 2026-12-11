import { Fragment, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DialogEkspor from '../components/DialogEkspor'
import Ikon from '../components/Ikon'
import Paginasi from '../components/Paginasi'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { namaBulan, rupiah, tanggalIndo } from '../lib/format'
import type { Kuitansi } from '../lib/types'
import { useNotifikasi } from '../lib/notifikasi'
import { usePaginasi } from '../lib/paginasi'
import { useData, useTutupDetail } from '../lib/useData'
import KuitansiBanyak from './KuitansiBanyak'
import KuitansiDetail from './KuitansiDetail'

type Penerima = { kunci: string; nama: string; kuitansi: Kuitansi[]; total: number; terakhir: string; terkait: number }

/** Kuitansi dikelompokkan per orang (nama penerima, tanpa beda huruf besar/kecil dan spasi). Data sudah urut terbaru dulu. */
function kelompokkan(data: Kuitansi[]): Penerima[] {
  const peta = new Map<string, Penerima>()
  for (const k of data) {
    const kunci = k.nama.trim().replace(/\s+/g, ' ').toLowerCase()
    const g = peta.get(kunci) ?? { kunci, nama: k.nama.trim(), kuitansi: [], total: 0, terakhir: k.tanggal, terkait: 0 }
    g.kuitansi.push(k)
    g.total += Number(k.jumlah)
    if (k.invoice_id) g.terkait++
    if (k.tanggal > g.terakhir) g.terakhir = k.tanggal
    peta.set(kunci, g)
  }
  return [...peta.values()].sort((a, b) => b.terakhir.localeCompare(a.terakhir) || a.nama.localeCompare(b.nama))
}

export default function KuitansiPage() {
  const { bisa } = useAuth()
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const q = new URLSearchParams({ bulan, cari }).toString()
  const { data, error, muat } = useData<Kuitansi[]>(`/kuitansi?${q}`)
  const [gagal, setGagal] = useState('')
  const { id: dilihat } = useParams()
  const tutupDetail = useTutupDetail('/kuitansi')
  const { beritahu, konfirmasi } = useNotifikasi()
  const hapus = async (x: Kuitansi) => {
    const ya = await konfirmasi({ judul: 'Hapus kuitansi?', pesan: <>Kuitansi <strong>{x.nomor}</strong> ({x.nama}, {rupiah(x.jumlah)}) akan dipindah ke tempat sampah dan masih bisa dipulihkan admin selama 30 hari.</> })
    if (!ya) return
    setGagal('')
    try {
      await api.del(`/kuitansi/${x.id}`)
      beritahu('Kuitansi dihapus', `${x.nomor} · ${x.nama}`)
      await muat()
    } catch (e) { setGagal((e as Error).message) }
  }
  const total = data?.reduce((s, x) => s + Number(x.jumlah), 0) ?? 0
  const penerima = data ? kelompokkan(data) : undefined
  const pag = usePaginasi(penerima, q)
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set())
  const [dicetak, setDicetak] = useState<Penerima | null>(null)
  // Saat mencari, semua kelompok langsung terbuka agar kuitansi yang cocok terlihat
  const buka = (k: string) => !!cari.trim() || terbuka.has(k)
  const alih = (k: string) => setTerbuka((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })

  return (
    <section>
      <header className="page-head">
        <h1>Kuitansi</h1>
        <p>Bukti penerimaan uang. Nomor otomatis, mis. 001/F/KUI/XII/2026.</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu="/kuitansi" judul="rekap kuitansi" bulanAwal={bulan} />
          {bisa('kuitansi.kelola') && <Link to="/kuitansi/baru" className="btn-utama"><Ikon nama="tambah" />Buat kuitansi</Link>}
        </div>
      </header>
      <div className="stat-grid">
        <KartuStat ikon="kuitansi" warna="ungu" label="Kuitansi" nilai={`${data?.length ?? 0} dokumen`} />
        <KartuStat ikon="dompet" warna="hijau" label="Uang diterima" nilai={rupiah(total)} />
        <KartuStat ikon="orang" warna="biru" label="Penerima" nilai={`${penerima?.length ?? 0} orang`} />
      </div>
      <div className="panel panel-daftar">
        <div className="form-baris">
          <Field label="Bulan"><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label="Cari nama / nomor / keperluan"><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <div className="ringkas"><span>{penerima?.length ?? 0} orang · {data?.length ?? 0} kuitansi<span className="titik"> ·</span></span><strong>{rupiah(total)}</strong></div>
        </div>
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data?.length === 0 ? <Kosong>{bulan || cari ? 'Tidak ada kuitansi yang cocok dengan filter.' : 'Belum ada kuitansi. Buat dari halaman invoice, atau klik “Buat kuitansi”.'}</Kosong> : (
          <>
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu tabel-penerima">
              <thead><tr><th>Diterima dari</th><th className="angka">Kuitansi</th><th>Terakhir</th><th className="angka">Total diterima</th><th className="kolom-aksi"><span className="sr-only">Rincian</span></th></tr></thead>
              <tbody>
                {pag.isi.map((g) => {
                  const terbukaG = buka(g.kunci)
                  const idRincian = `rincian-${g.kunci.replace(/[^a-z0-9]+/g, '-')}`
                  return (
                    <Fragment key={g.kunci}>
                      <tr className={terbukaG ? 'baris-penerima terbuka' : 'baris-penerima'} onClick={() => alih(g.kunci)}>
                        <td className="kartu-judul">
                          <span className="penerima-nama">
                            <span className="avatar-kecil" aria-hidden="true">{g.nama.charAt(0).toUpperCase()}</span>
                            <span>{g.nama}{g.terkait > 0 && <div className="sub">{g.terkait} untuk invoice</div>}</span>
                          </span>
                        </td>
                        <td className="angka" data-label="Kuitansi">{g.kuitansi.length}×</td>
                        <td className="nowrap" data-label="Terakhir">{tanggalIndo(g.terakhir)}</td>
                        <td className="angka" data-label="Total diterima"><strong>{rupiah(g.total)}</strong></td>
                        <td className="kolom-aksi">
                          <button type="button" className="tombol-rincian" aria-expanded={terbukaG} aria-controls={idRincian}
                            onClick={(e) => { e.stopPropagation(); alih(g.kunci) }}>
                            <span>{terbukaG ? 'Tutup' : 'Rincian'}</span><Ikon nama="bawah" />
                          </button>
                        </td>
                      </tr>
                      {terbukaG && (
                        <tr className="baris-rincian" id={idRincian}>
                          <td colSpan={5}>
                            <div className="rincian-kepala">
                              <span>{g.kuitansi.length} kuitansi · <strong>{rupiah(g.total)}</strong>{bulan && <> · {namaBulan(bulan)}</>}</span>
                              <button type="button" className="btn-kecil" onClick={() => setDicetak(g)}><Ikon nama="cetak" />Cetak semua ({g.kuitansi.length})</button>
                            </div>
                            <ul className="daftar-kuitansi-orang">
                              {g.kuitansi.map((x) => (
                                <li key={x.id}>
                                  <div className="rk-info">
                                    <Link className="tautan mono" to={`/kuitansi/${x.id}`} state={{ dariDaftar: true }}>{x.nomor}</Link>
                                    <span className="rk-untuk">{x.untuk_pembayaran}{x.nomor_invoice && <span className="mono"> · {x.nomor_invoice}</span>}</span>
                                  </div>
                                  <span className="rk-tanggal">{tanggalIndo(x.tanggal)}</span>
                                  <strong className="rk-jumlah">{rupiah(x.jumlah)}</strong>
                                  <AksiBaris dasar={`/kuitansi/${x.id}`} nama={`kuitansi ${x.nomor}`} jenis="kuitansi" onHapus={() => hapus(x)} />
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Paginasi p={pag} satuan="penerima" />
          </>
        )}
      </div>
      {dicetak && <KuitansiBanyak nama={dicetak.nama} kuitansi={dicetak.kuitansi} periode={bulan ? namaBulan(bulan) : ''} onTutup={() => setDicetak(null)} />}
      {dilihat && <KuitansiDetail key={dilihat} onTutup={tutupDetail} onBerubah={muat} />}
    </section>
  )
}
