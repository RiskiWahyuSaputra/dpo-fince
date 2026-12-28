import { useMemo, useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import DetailPengeluaran from '../components/DetailPengeluaran'
import DialogEkspor from '../components/DialogEkspor'
import DialogPerjalanan from '../components/DialogPerjalanan'
import Ikon from '../components/Ikon'
import Paginasi from '../components/Paginasi'
import { AksiBaris, Field, KartuStat, Kosong } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { bulanIni, namaBulan, rupiah, tanggalPendek } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import { usePaginasi } from '../lib/paginasi'
import { BUKU, bukuSederhana, kompresFoto, namaPerjalanan, rentangPerjalanan, warnaKategori, type Buku, type Pengeluaran, type Perjalanan } from '../lib/pengeluaran'
import { useData } from '../lib/useData'

type Status = { ai: boolean }
type Antrean = {
  kunci: string; nama: string; pratinjau: string
  status: 'antre' | 'proses' | 'selesai' | 'gagal'; pesan?: string; hasil?: Pengeluaran; file: File
}

/** Area unggah struk: banyak foto sekaligus, dibaca AI satu per satu lalu langsung tersimpan */
function UnggahStruk({ buku, onTersimpan, bulan, keBulan }: { buku: Buku; onTersimpan: () => void; bulan: string; keBulan: (b: string) => void }) {
  const [antrean, setAntrean] = useState<Antrean[]>([])
  const [seret, setSeret] = useState(false)
  const kamera = useRef<HTMLInputElement>(null)
  const berkas = useRef<HTMLInputElement>(null)
  const berjalan = useRef(false)
  const daftar = useRef<Antrean[]>([])

  const perbarui = (kunci: string, ubah: Partial<Antrean>) => {
    daftar.current = daftar.current.map((x) => (x.kunci === kunci ? { ...x, ...ubah } : x))
    setAntrean(daftar.current)
  }

  const proses = async () => {
    if (berjalan.current) return
    berjalan.current = true
    // Satu per satu agar tidak terkena batas pemakaian AI
    for (let x = daftar.current.find((a) => a.status === 'antre'); x; x = daftar.current.find((a) => a.status === 'antre')) {
      perbarui(x.kunci, { status: 'proses', pesan: 'Membaca struk…' })
      try {
        const fd = new FormData()
        fd.append('foto', await kompresFoto(x.file), 'struk.jpg')
        const hasil = await api.post<Pengeluaran & { kembar_id: number | null }>(`/pengeluaran/scan?buku=${buku}`, fd)
        perbarui(x.kunci, { status: 'selesai', hasil, pesan: '' })
        onTersimpan()
      } catch (e) {
        perbarui(x.kunci, { status: 'gagal', pesan: (e as Error).message })
      }
    }
    berjalan.current = false
  }

  const tambah = (files: FileList | File[] | null) => {
    const foto = [...(files ?? [])].filter((f) => f.type.startsWith('image/'))
    if (!foto.length) return
    const baru = foto.map((file, i) => ({
      kunci: `${Date.now()}-${i}-${file.name}`, nama: file.name, pratinjau: URL.createObjectURL(file), status: 'antre' as const, file,
    }))
    daftar.current = [...baru, ...daftar.current]
    setAntrean(daftar.current)
    proses()
  }
  const ulang = (kunci: string) => { perbarui(kunci, { status: 'antre', pesan: '' }); proses() }
  const bersihkan = () => {
    daftar.current.filter((x) => x.status === 'selesai' || x.status === 'gagal').forEach((x) => URL.revokeObjectURL(x.pratinjau))
    daftar.current = daftar.current.filter((x) => x.status === 'antre' || x.status === 'proses')
    setAntrean(daftar.current)
  }
  const jatuh = (e: DragEvent) => { e.preventDefault(); setSeret(false); tambah(e.dataTransfer.files) }

  const sibuk = antrean.some((x) => x.status === 'antre' || x.status === 'proses')

  return (
    <div className="panel unggah-panel">
      <div className={seret ? 'zona-struk diseret' : 'zona-struk'}
        onDragOver={(e) => { e.preventDefault(); setSeret(true) }} onDragLeave={() => setSeret(false)} onDrop={jatuh}>
        <span className="zona-ikon"><Ikon nama="ai" /></span>
        <div className="zona-teks">
          <h2>Scan struk dengan AI</h2>
          <p>Foto struk atau nota pembelian. AI membaca toko, tanggal, barang, dan total, lalu langsung masuk rekap. Bisa beberapa foto sekaligus.</p>
        </div>
        <div className="zona-aksi">
          <button type="button" className="btn-utama" onClick={() => kamera.current?.click()}><Ikon nama="kamera" />Foto struk</button>
          <button type="button" className="btn-kedua" onClick={() => berkas.current?.click()}><Ikon nama="gambar" />Pilih dari galeri</button>
        </div>
        <input ref={kamera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { tambah(e.target.files); e.target.value = '' }} />
        <input ref={berkas} type="file" accept="image/*" multiple hidden onChange={(e) => { tambah(e.target.files); e.target.value = '' }} />
      </div>

      {antrean.length > 0 && (
        <>
          <ul className="antrean-struk" aria-live="polite">
            {antrean.map((x) => (
              <li key={x.kunci} className={`antrean-${x.status}`}>
                <img src={x.pratinjau} alt="" />
                <span className="antrean-isi">
                  {x.status === 'selesai' && x.hasil ? (
                    <>
                      <strong>{x.hasil.toko}</strong>
                      <small>{tanggalPendek(x.hasil.tanggal)} · {x.hasil.kategori} · {x.hasil.item.length} barang</small>
                      {x.hasil.catatan_ai && <small className="antrean-ragu"><Ikon nama="peringatan" />{x.hasil.catatan_ai}</small>}
                    </>
                  ) : (
                    <>
                      <strong>{x.status === 'gagal' ? 'Gagal dibaca' : x.status === 'proses' ? 'Membaca struk…' : 'Menunggu giliran'}</strong>
                      <small>{x.pesan || x.nama}</small>
                    </>
                  )}
                </span>
                <span className="antrean-kanan">
                  {x.status === 'proses' && <span className="pemutar" aria-label="Sedang diproses" />}
                  {x.status === 'selesai' && x.hasil && (
                    <>
                      <strong>{rupiah(x.hasil.total)}</strong>
                      {bulan && x.hasil.tanggal.slice(0, 7) !== bulan && (
                        <button type="button" className="btn-kecil" onClick={() => keBulan(x.hasil!.tanggal.slice(0, 7))}
                          title="Tanggal struk ada di bulan lain, jadi tidak tampil di daftar bulan ini">Lihat {namaBulan(x.hasil.tanggal.slice(0, 7))}</button>
                      )}
                      <Link className="btn-kecil" to={`${BUKU[buku].path}/${x.hasil.id}`}>Cek</Link>
                    </>
                  )}
                  {x.status === 'gagal' && <button type="button" className="btn-kecil" onClick={() => ulang(x.kunci)}><Ikon nama="pulihkan" />Coba lagi</button>}
                </span>
              </li>
            ))}
          </ul>
          {!sibuk && <button type="button" className="btn-teks-gelap antrean-bersih" onClick={bersihkan}>Bersihkan daftar unggahan</button>}
        </>
      )}
    </div>
  )
}

/** perjalanan: vacation per perjalanan (id, atau 'lepas' untuk yang belum masuk perjalanan) */
export default function PengeluaranPage({ buku, perjalanan }: { buku: Buku; perjalanan?: string }) {
  const info = BUKU[buku]
  // Vacation: dicatat manual dengan bukti pembayaran, tanpa scan AI dan tanpa status "perlu dicek"
  const sederhana = bukuSederhana(buku)
  const satuan = sederhana ? 'catatan' : 'struk'
  const { bisa, admin } = useAuth()
  // ?bulan=YYYY-MM dari halaman simpan: langsung tampilkan bulan sesuai tanggal struk
  const [param] = useSearchParams()
  // Isi satu perjalanan ditampilkan semuanya, tidak per bulan
  const [bulan, setBulan] = useState(() => param.get('bulan') ?? (perjalanan ? '' : bulanIni()))
  const [cari, setCari] = useState('')
  const [kategori, setKategori] = useState('')
  const [hanyaCek, setHanyaCek] = useState(false)
  const q = new URLSearchParams({ buku, bulan, cari, ...(perjalanan ? { perjalanan } : {}) }).toString()
  const idPj = perjalanan && perjalanan !== 'lepas' ? perjalanan : ''
  const { data: pj, error: errorPj, muat: muatPj } = useData<Perjalanan>(idPj ? `/perjalanan/${idPj}` : null)
  const nav = useNavigate()
  const { data, error, muat } = useData<Pengeluaran[]>(`/pengeluaran?${q}`)
  const { data: status } = useData<Status>('/pengeluaran/status')
  const { beritahu, konfirmasi } = useNotifikasi()
  const [gagal, setGagal] = useState('')
  const [dilihat, setDilihat] = useState<Pengeluaran | null>(null)

  const perKategori = useMemo(() => {
    const peta = new Map<string, { n: number; total: number }>()
    for (const x of data ?? []) {
      const v = peta.get(x.kategori) ?? { n: 0, total: 0 }
      peta.set(x.kategori, { n: v.n + 1, total: v.total + x.total })
    }
    return [...peta.entries()].map(([k, v]) => ({ kategori: k, ...v })).sort((a, b) => b.total - a.total)
  }, [data])
  const daftar = useMemo(() => (data ?? []).filter((x) => (!kategori || x.kategori === kategori) && (!hanyaCek || x.perlu_cek)), [data, kategori, hanyaCek])
  const pag = usePaginasi(data ? daftar : null, `${q}|${kategori}|${hanyaCek}`)
  const total = (data ?? []).reduce((s, x) => s + x.total, 0)
  const perluCek = (data ?? []).filter((x) => x.perlu_cek).length

  const hapus = async (x: Pengeluaran) => {
    const ya = await konfirmasi({ judul: 'Hapus pengeluaran?', pesan: <>{sederhana ? 'Pengeluaran' : 'Struk'} <strong>{x.toko}</strong> sebesar {rupiah(x.total)} akan dipindah ke tempat sampah dan masih bisa dipulihkan admin selama 30 hari.</> })
    if (!ya) return
    setGagal('')
    try {
      await api.del(`/pengeluaran/${x.id}`)
      setDilihat(null)
      beritahu('Pengeluaran dihapus', `${x.toko} · ${rupiah(x.total)}`)
      await muat()
    } catch (e) { setGagal((e as Error).message) }
  }

  const adaFilter = bulan || cari || kategori || hanyaCek
  const catatBaru = `${info.path}/baru${perjalanan ? `?perjalanan=${perjalanan}` : ''}`

  const hapusPerjalanan = async () => {
    if (!pj) return
    const ya = await konfirmasi({ judul: 'Hapus perjalanan?', pesan: <>Perjalanan <strong>{namaPerjalanan(pj)}</strong> akan dihapus. Hanya perjalanan tanpa pengeluaran yang bisa dihapus.</> })
    if (!ya) return
    setGagal('')
    try {
      await api.del(`/perjalanan/${pj.id}`)
      beritahu('Perjalanan dihapus', namaPerjalanan(pj))
      nav(info.path)
    } catch (e) { setGagal((e as Error).message) }
  }

  if (errorPj) return <p className="pesan-error">{errorPj}</p>

  return (
    <section>
      {perjalanan ? (
        <header className="page-head">
          <Link className="tautan-kembali" to={info.path}><Ikon nama="kembali" />{info.judul}</Link>
          <h1>{perjalanan === 'lepas' ? 'Belum masuk perjalanan' : pj ? namaPerjalanan(pj) : 'Memuat…'}</h1>
          <p>{perjalanan === 'lepas'
            ? 'Pengeluaran vacation yang belum dimasukkan ke perjalanan. Buka pengeluarannya lalu pilih perjalanan.'
            : pj ? [rentangPerjalanan(pj), pj.catatan].filter(Boolean).join(' · ') : ''}</p>
          <div className="aksi-kepala aksi-sebaris">
            {pj && bisa('pengeluaran.kelola') && <DialogPerjalanan ubah={pj} kelasTombol="btn-kedua" onSimpan={() => muatPj()} />}
            {pj && bisa('pengeluaran.hapus') && <button type="button" className="btn-kedua btn-bahaya" onClick={hapusPerjalanan}><Ikon nama="hapus" />Hapus</button>}
            {bisa('pengeluaran.kelola') && perjalanan !== 'lepas' && <Link to={catatBaru} className="btn-utama"><Ikon nama="tambah" />Catat pengeluaran</Link>}
          </div>
        </header>
      ) : (
      <header className="page-head">
        <h1>{info.judul}</h1>
        <p>{sederhana
          ? 'Biaya liburan: kendaraan, hotel, villa, tiket, dan lainnya, lengkap dengan bukti pembayarannya.'
          : 'Belanja dan pembelian dari struk atau nota. Cukup foto strukmu, AI yang mencatat dan memasukkannya ke rekap.'}</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu={info.ekspor} judul={`rekap ${info.judul.toLowerCase()}`} bulanAwal={bulan} />
          {bisa('pengeluaran.kelola') && <Link to={catatBaru} className={sederhana ? 'btn-utama' : 'btn-kedua'}><Ikon nama="tambah" />{sederhana ? 'Catat pengeluaran' : 'Isi manual'}</Link>}
        </div>
      </header>
      )}

      {!sederhana && bisa('pengeluaran.kelola') && status && (status.ai
        ? <UnggahStruk buku={buku} onTersimpan={muat} bulan={bulan} keBulan={setBulan} />
        : (
          <div className="panel info-ai">
            <Ikon nama="ai" />
            <p><strong>Scan struk dengan AI belum aktif.</strong>{' '}
              {admin ? 'Isi GROQ_API_KEY di file .env server lalu restart aplikasi.' : 'Hubungi admin untuk mengaktifkannya.'}{' '}
              Sementara itu pengeluaran tetap bisa dicatat lewat “Isi manual”.</p>
          </div>
        ))}

      <div className="stat-grid">
        <KartuStat ikon={info.ikon} warna="merah" label={`Total ${perjalanan ? 'perjalanan' : info.judul.toLowerCase()} · ${data?.length ?? 0} ${satuan}`} nilai={rupiah(total)} />
        <KartuStat ikon="dompet" warna="ungu" label={`Rata-rata per ${satuan}`} nilai={rupiah(data?.length ? Math.round(total / data.length) : 0)} />
        <KartuStat ikon="laba" warna="biru" label={perKategori[0] ? `Terbesar · ${perKategori[0].kategori}` : 'Kategori terbesar'} nilai={rupiah(perKategori[0]?.total ?? 0)} />
        {sederhana
          ? <KartuStat ikon="gambar" warna="hijau" label="Tanpa bukti pembayaran" nilai={`${(data ?? []).filter((x) => !x.ada_foto).length} ${satuan}`} />
          : <KartuStat ikon="peringatan" warna="hijau" label="Perlu dicek" nilai={`${perluCek} struk`} />}
      </div>

      {perKategori.length > 0 && (
        <div className="panel">
          <h2 className="judul-panel">Per kategori{bulan ? '' : ' (semua waktu)'}</h2>
          <ul className="bar-kategori">
            {perKategori.map((k) => (
              <li key={k.kategori}>
                <button type="button" className={kategori === k.kategori ? 'dipilih' : undefined}
                  onClick={() => setKategori(kategori === k.kategori ? '' : k.kategori)} aria-pressed={kategori === k.kategori}>
                  <span className="bk-nama"><i style={{ background: warnaKategori(k.kategori) }} />{k.kategori}<small>{k.n} {satuan}</small></span>
                  <span className="bk-jalur"><span style={{ width: `${Math.max(2, (k.total / perKategori[0].total) * 100)}%`, background: warnaKategori(k.kategori) }} /></span>
                  <strong>{rupiah(k.total)}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="panel panel-daftar">
        <div className="form-baris form-baris-voucher">
          <Field label={perjalanan ? 'Bulan (kosong = semua)' : 'Bulan'}><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></Field>
          <Field label={sederhana ? 'Cari kebutuhan / catatan' : 'Cari penerima / barang'}><input type="search" value={cari} onChange={(e) => setCari(e.target.value)} /></Field>
          <Field label="Kategori">
            <select value={kategori} onChange={(e) => setKategori(e.target.value)}>
              <option value="">Semua kategori</option>
              {perKategori.map((k) => <option key={k.kategori} value={k.kategori}>{k.kategori} ({k.n})</option>)}
              {kategori && !perKategori.some((k) => k.kategori === kategori) && <option value={kategori}>{kategori} (0)</option>}
            </select>
          </Field>
          <div className="ringkas">Total <strong>{rupiah(daftar.reduce((s, x) => s + x.total, 0))}</strong></div>
        </div>
        {!sederhana && <div className="saring-status" role="group" aria-label="Saring status">
          <button type="button" className="chip" aria-pressed={!hanyaCek} onClick={() => setHanyaCek(false)}>Semua<span className="chip-jumlah">{data?.length ?? 0}</span></button>
          <button type="button" className="chip" aria-pressed={hanyaCek} onClick={() => setHanyaCek(true)}>Perlu dicek<span className="chip-jumlah">{perluCek}</span></button>
        </div>}
        {(error || gagal) && <p className="pesan-error">{error || gagal}</p>}
        {data && daftar.length === 0 ? <Kosong>{adaFilter ? 'Tidak ada pengeluaran yang cocok dengan filter.' : (perjalanan === 'lepas' ? 'Semua pengeluaran vacation sudah masuk perjalanan.' : sederhana ? 'Belum ada pengeluaran di perjalanan ini. Klik "Catat pengeluaran" untuk mulai.' : 'Belum ada pengeluaran. Foto struk pertamamu di atas.')}</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu tabel-pengeluaran">
              <thead>
                <tr><th>{sederhana ? 'Kebutuhan' : 'Penerima'}</th><th>Tanggal</th><th>Kategori</th><th className="angka">Total</th><th>{sederhana ? 'Bukti' : 'Status'}</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr>
              </thead>
              <tbody>
                {pag.isi.map((x) => (
                  <tr key={x.id}>
                    <td className="kartu-judul">
                      <span className="pg-toko">
                        {x.ada_foto
                          ? <img className="pg-mini" src={`/api/pengeluaran/${x.id}/foto`} alt="" loading="lazy" />
                          : <span className="pg-mini pg-mini-kosong"><Ikon nama={info.ikon} /></span>}
                        <span>
                          <button type="button" className="tautan tombol-tautan" onClick={() => setDilihat(x)}>{x.toko}</button>
                          <div className="sub">{x.item.slice(0, 3).map((i) => i.nama).join(', ')}{x.item.length > 3 ? ` +${x.item.length - 3} lagi` : ''}{x.metode_bayar ? ` · ${x.metode_bayar}` : ''}</div>
                        </span>
                      </span>
                    </td>
                    <td className="nowrap" data-label="Tanggal">{tanggalPendek(x.tanggal)}</td>
                    <td data-label="Kategori"><span className="label-kategori"><i style={{ background: warnaKategori(x.kategori) }} />{x.kategori}</span></td>
                    <td className="angka" data-label="Total">{rupiah(x.total)}</td>
                    <td data-label={sederhana ? 'Bukti' : 'Status'}>
                      {sederhana ? (x.ada_foto ? <span className="label-hijau"><Ikon nama="cek" /> Ada</span> : <span className="label-kuning">Belum ada</span>)
                        : x.perlu_cek ? <span className="label-kuning" title={x.catatan_ai || undefined}>Perlu dicek</span>
                        : x.sumber === 'ai' ? <span className="label-hijau"><Ikon nama="ai" /> AI · dicek</span>
                        : <span className="label-abu">Manual</span>}
                    </td>
                    <td className="kolom-aksi"><AksiBaris dasar={`${info.path}/${x.id}`} nama={`pengeluaran ${x.toko}`} jenis="pengeluaran" onLihat={() => setDilihat(x)} onHapus={() => hapus(x)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginasi p={pag} satuan={satuan} />
      </div>
      <DetailPengeluaran p={dilihat} onTutup={() => setDilihat(null)} onHapus={hapus} />
    </section>
  )
}
