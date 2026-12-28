import { useState } from 'react'
import { Link } from 'react-router-dom'
import Ikon from '../components/Ikon'
import { Field, Kosong, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { tanggalPendek } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import { useData } from '../lib/useData'

type Aktivitas = { id: number; waktu: string; pengguna_id: number | null; pengguna_nama: string; aksi: string; jenis: string; objek_id: number | null; ringkasan: string }
type Sampah = { id: number; jenis: string; objek_id: number; ringkasan: string; dihapus_oleh: string; dihapus_pada: string; sisa_hari: number }
type Tab = 'aktivitas' | 'sampah' | 'backup'

const AKSI: Record<string, { teks: string; kelas: string }> = {
  buat: { teks: 'Membuat', kelas: 'label-hijau' },
  ubah: { teks: 'Mengubah', kelas: 'label-kuning' },
  hapus: { teks: 'Menghapus', kelas: 'label-merah' },
  pulihkan: { teks: 'Memulihkan', kelas: 'label-hijau' },
  hapus_permanen: { teks: 'Hapus permanen', kelas: 'label-merah' },
  login: { teks: 'Login', kelas: 'label-abu' },
  login_dikunci: { teks: 'Login dikunci', kelas: 'label-merah' },
  unduh_backup: { teks: 'Unduh backup', kelas: 'label-abu' },
}
const JENIS: Record<string, string> = {
  invoice: 'Invoice', kuitansi: 'Kuitansi', tukar_voucher: 'Tukar voucher', pengeluaran: 'Pengeluaran', perjalanan: 'Perjalanan vacation', pengaturan: 'Template surat',
  berkas: 'Gambar dokumen', pengguna: 'Pengguna', hak_akses: 'Hak akses', sistem: 'Sistem',
}
/** Tautan ke data yang masih ada; data terhapus tidak ditautkan */
const TAUTAN: Record<string, (id: number) => string> = {
  invoice: (id) => `/invoice/${id}`, kuitansi: (id) => `/kuitansi/${id}`, tukar_voucher: () => '/tukar-voucher', pengeluaran: (id) => `/pengeluaran/${id}`, perjalanan: (id) => `/pengeluaran-vacation/tujuan/${id}`,
}
const waktu = (s: string) => `${tanggalPendek(s.slice(0, 10))} ${s.slice(11, 16)}`

function DaftarAktivitas() {
  const [jenis, setJenis] = useState('')
  const { data, error } = useData<Aktivitas[]>(`/aktivitas?${new URLSearchParams(jenis ? { jenis } : {})}`)
  return (
    <>
      <div className="form-baris">
        <Field label="Jenis data">
          <select value={jenis} onChange={(e) => setJenis(e.target.value)}>
            <option value="">Semua</option>
            {Object.entries(JENIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <div className="ringkas">{data?.length ?? 0} aktivitas terakhir</div>
      </div>
      {error && <p className="pesan-error">{error}</p>}
      {data?.length === 0 ? <Kosong>Belum ada aktivitas tercatat.</Kosong> : (
        <ol className="daftar-aktivitas">
          {data?.map((a) => {
            const label = AKSI[a.aksi] ?? { teks: a.aksi, kelas: 'label-abu' }
            const ke = a.objek_id && a.aksi !== 'hapus' && a.aksi !== 'hapus_permanen' ? TAUTAN[a.jenis]?.(a.objek_id) : undefined
            return (
              <li key={a.id}>
                <span className="akt-waktu">{waktu(a.waktu)}</span>
                <span className="akt-isi">
                  <span className="akt-kepala">
                    <strong>{a.pengguna_nama || 'Sistem'}</strong>
                    <span className={label.kelas}>{label.teks}</span>
                    <span className="akt-jenis">{JENIS[a.jenis] ?? a.jenis}</span>
                  </span>
                  {ke ? <Link className="tautan akt-ringkas" to={ke}>{a.ringkasan}</Link> : <span className="akt-ringkas">{a.ringkasan}</span>}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}

function TempatSampah() {
  const { bisa } = useAuth()
  const { data, error, muat } = useData<Sampah[]>('/tempat-sampah')
  const aksi = useAksi()
  const { beritahu, konfirmasi } = useNotifikasi()
  const pulihkan = async (s: Sampah) => {
    let hasil: { catatan: string } | undefined
    if (!(await aksi.jalankan(async () => { hasil = await api.post(`/tempat-sampah/${s.id}/pulihkan`) }))) return
    beritahu(`${JENIS[s.jenis]} dipulihkan`, hasil?.catatan || s.ringkasan)
    await muat()
  }
  const hapus = async (s: Sampah) => {
    const ya = await konfirmasi({ judul: 'Hapus permanen?', pesan: <><strong>{s.ringkasan}</strong> akan dihapus selamanya dan tidak bisa dipulihkan lagi.</> })
    if (!ya || !(await aksi.jalankan(() => api.del(`/tempat-sampah/${s.id}`)))) return
    beritahu('Dihapus permanen', s.ringkasan)
    await muat()
  }
  return (
    <>
      <p className="catatan">Data yang dihapus disimpan di sini selama 30 hari, lalu terhapus otomatis. Memulihkan mengembalikan data beserta rinciannya; nomor dokumen yang sudah dipakai dokumen lain diganti nomor baru.</p>
      {error && <p className="pesan-error">{error}</p>}
      <Pesan error={aksi.error} />
      {data?.length === 0 ? <Kosong>Tempat sampah kosong.</Kosong> : (
        <div className="tabel-wrap">
          <table className="tabel tabel-kartu">
            <thead><tr><th>Data</th><th>Jenis</th><th>Dihapus</th><th>Sisa</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.id}>
                  <td className="kartu-judul">{s.ringkasan}</td>
                  <td data-label="Jenis">{JENIS[s.jenis] ?? s.jenis}</td>
                  <td data-label="Dihapus"><span>{waktu(s.dihapus_pada)}<div className="sub">oleh {s.dihapus_oleh || '-'}</div></span></td>
                  <td className="nowrap" data-label="Sisa"><span className={s.sisa_hari <= 3 ? 'label-merah' : 'label-abu'}>{Math.max(0, s.sisa_hari)} hari</span></td>
                  <td className="kolom-aksi">
                    <div className="aksi-sebaris aksi-sampah">
                      {bisa('sampah.kelola') && <>
                      <button type="button" className="btn-kecil btn-kecil-utama" onClick={() => pulihkan(s)} disabled={aksi.kirim}><Ikon nama="pulihkan" />Pulihkan</button>
                      <button type="button" className="btn-kecil btn-kecil-bahaya" onClick={() => hapus(s)} disabled={aksi.kirim}><Ikon nama="hapus" />Hapus permanen</button>
                      </>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function Backup() {
  return (
    <div className="backup-isi">
      <div className="backup-kartu">
        <span className="stat-ikon stat-biru"><Ikon nama="unduh" /></span>
        <div>
          <h3>Unduh backup sekarang</h3>
          <p>Seluruh database (invoice, kuitansi, tukar voucher, pengaturan, gambar kop/ttd, pengguna) dalam satu file <span className="mono">.sql.gz</span>. Simpan di laptop atau Google Drive sebagai salinan di luar server.</p>
          <a className="btn-utama" href="/api/backup/unduh" download><Ikon nama="unduh" />Unduh backup database</a>
        </div>
      </div>
      <div className="backup-kartu">
        <span className="stat-ikon stat-hijau"><Ikon nama="riwayat" /></span>
        <div>
          <h3>Backup otomatis harian</h3>
          <p>Server membuat backup setiap hari pukul 02.30 WIB dan menyimpannya 14 hari di <span className="mono">/var/backups/dpo-finance</span>. Disarankan tetap mengunduh backup minimal seminggu sekali, agar ada salinan bila server bermasalah.</p>
        </div>
      </div>
    </div>
  )
}

export default function RiwayatPage() {
  const { bisa } = useAuth()
  const TAB = ([
    { k: 'aktivitas', label: 'Riwayat aktivitas', izin: bisa('riwayat.lihat') },
    { k: 'sampah', label: 'Tempat sampah', izin: bisa('riwayat.lihat', 'sampah.kelola') },
    { k: 'backup', label: 'Backup', izin: bisa('backup.unduh') },
  ] as { k: Tab; label: string; izin: boolean }[]).filter((t) => t.izin)
  const [tab, setTab] = useState<Tab>(TAB[0]?.k ?? 'aktivitas')
  return (
    <section>
      <header className="page-head">
        <h1>Riwayat & Backup</h1>
        <p>Siapa mengubah apa dan kapan, data yang terhapus, dan cadangan database.</p>
      </header>
      <div className="panel">
        <div className="saring-status" role="tablist" aria-label="Bagian">
          {TAB.map((t) => (
            <button key={t.k} type="button" role="tab" className="chip" aria-selected={tab === t.k} aria-pressed={tab === t.k} onClick={() => setTab(t.k)}>{t.label}</button>
          ))}
        </div>
        {tab === 'aktivitas' ? <DaftarAktivitas /> : tab === 'sampah' ? <TempatSampah /> : <Backup />}
      </div>
    </section>
  )
}
