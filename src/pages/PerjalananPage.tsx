import { Link, useNavigate } from 'react-router-dom'
import DialogEkspor from '../components/DialogEkspor'
import DialogPerjalanan from '../components/DialogPerjalanan'
import Ikon from '../components/Ikon'
import RutePesawat from '../components/RutePesawat'
import { KartuStat, Kosong } from '../components/ui'
import { useAuth } from '../lib/auth'
import { bulanIni, rupiah } from '../lib/format'
import { BUKU, namaPerjalanan, pathPerjalanan, rentangPerjalanan, warnaKategori, type Perjalanan } from '../lib/pengeluaran'
import { useData } from '../lib/useData'

type Data = { daftar: Perjalanan[]; lepas: { jumlah: number; total: number } }

/** Pengeluaran Vacation: satu kartu per perjalanan (mis. Bandung -> Bali); klik untuk melihat pengeluarannya */
export default function PerjalananPage() {
  const info = BUKU.vacation
  const { bisa } = useAuth()
  const nav = useNavigate()
  const { data, error } = useData<Data>('/perjalanan')
  const daftar = data?.daftar ?? []
  const lepas = data?.lepas ?? { jumlah: 0, total: 0 }
  const total = daftar.reduce((s, x) => s + x.total, 0) + lepas.total
  const jumlah = daftar.reduce((s, x) => s + x.jumlah, 0) + lepas.jumlah

  return (
    <section>
      <header className="page-head">
        <h1>{info.judul}</h1>
        <p>Biaya liburan per perjalanan. Pilih kartu untuk melihat dan mencatat pengeluarannya.</p>
        <div className="aksi-kepala aksi-sebaris">
          <DialogEkspor menu={info.ekspor} judul={`rekap ${info.judul.toLowerCase()}`} bulanAwal={bulanIni()} />
          {bisa('pengeluaran.kelola') && <DialogPerjalanan lepas={lepas.jumlah} onSimpan={(id) => nav(pathPerjalanan(id))} />}
        </div>
      </header>

      <div className="stat-grid">
        <KartuStat ikon="vacation" warna="biru" label="Jumlah perjalanan" nilai={`${daftar.length} perjalanan`} />
        <KartuStat ikon="pengeluaran" warna="merah" label={`Total vacation · ${jumlah} catatan`} nilai={rupiah(total)} />
      </div>

      {error && <p className="pesan-error">{error}</p>}
      {data && !daftar.length && !lepas.jumlah && (
        <Kosong>Belum ada perjalanan. Klik “Tambah perjalanan”, mis. dari Bandung ke Bali, lalu catat pengeluarannya.</Kosong>
      )}

      <ul className="grid-perjalanan">
        {daftar.map((p, i) => (
          <li key={p.id}>
            <Link className="kartu-perjalanan" to={pathPerjalanan(p.id)} aria-label={`${namaPerjalanan(p)}, ${rupiah(p.total)}, ${p.jumlah} pengeluaran`}>
              <RutePesawat asal={p.asal} tujuan={p.tujuan} mulai={i * 1.3} />
              <div className="kp-isi">
                <span className="kp-tanggal"><Ikon nama="kalender" />{rentangPerjalanan(p)}</span>
                <strong className="kp-total">{rupiah(p.total)}</strong>
                <span className="kp-jumlah">{p.jumlah ? `${p.jumlah} pengeluaran` : 'Belum ada pengeluaran'}</span>
              </div>
              {p.total > 0 && (
                <>
                  <span className="kp-bar" aria-hidden="true">
                    {p.kategori.map((k) => <i key={k.kategori} style={{ width: `${(k.total / p.total) * 100}%`, background: warnaKategori(k.kategori) }} />)}
                  </span>
                  <span className="kp-kategori">
                    {p.kategori.slice(0, 3).map((k) => <span key={k.kategori}><i style={{ background: warnaKategori(k.kategori) }} />{k.kategori}</span>)}
                    {p.kategori.length > 3 && <span>+{p.kategori.length - 3}</span>}
                  </span>
                </>
              )}
              <span className="kp-buka">Lihat pengeluaran <Ikon nama="panah" /></span>
            </Link>
          </li>
        ))}
        {lepas.jumlah > 0 && (
          <li>
            <Link className="kartu-perjalanan kp-lepas" to={pathPerjalanan('lepas')}>
              <span className="kp-lepas-ikon"><Ikon nama="peringatan" /></span>
              <div className="kp-isi">
                <h2>Belum masuk perjalanan</h2>
                <strong className="kp-total">{rupiah(lepas.total)}</strong>
                <span className="kp-jumlah">{lepas.jumlah} pengeluaran. Masukkan lewat “Tambah perjalanan” atau ubah tiap pengeluaran.</span>
              </div>
              <span className="kp-buka">Lihat pengeluaran <Ikon nama="panah" /></span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  )
}
