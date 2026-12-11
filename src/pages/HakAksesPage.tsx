import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Ikon from '../components/Ikon'
import { Field, KartuSet, Kosong, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { GRUP_IZIN, SEMUA_IZIN, type Izin } from '../lib/izin'
import { useNotifikasi } from '../lib/notifikasi'
import { useData } from '../lib/useData'

type Peran = { id: number; nama: string; keterangan: string; sistem: boolean; izin: Izin[]; jumlah_pengguna: number }
type Form = { id: number | null; nama: string; keterangan: string; izin: Izin[] }

const formKosong = (): Form => ({ id: null, nama: '', keterangan: '', izin: ['dashboard.lihat'] })

export default function HakAksesPage() {
  const { pengguna, bisa } = useAuth()
  const { data, error, muat } = useData<Peran[]>('/peran')
  const [f, setF] = useState<Form>(formKosong)
  const aksi = useAksi()
  const { beritahu, konfirmasi } = useNotifikasi()
  const formRef = useRef<HTMLFormElement>(null)
  const milik = (k: Izin) => !!pengguna?.izin.includes(k)

  const pilih = (p: Peran) => {
    setF({ id: p.id, nama: p.nama, keterangan: p.keterangan, izin: [...p.izin] })
    aksi.setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const salin = (p: Peran) => {
    setF({ id: null, nama: `${p.nama} (salinan)`, keterangan: p.keterangan, izin: p.izin.filter(milik) })
    aksi.setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const batal = () => { setF(formKosong()); aksi.setError('') }

  const centang = (k: Izin, nyala: boolean) => setF((x) => {
    let izin = nyala ? [...x.izin, k] : x.izin.filter((y) => y !== k)
    // Kelola/hapus butuh lihat; mematikan lihat ikut mematikan kelola/hapus
    const [modul, jenis] = k.split('.')
    if (nyala && (jenis === 'kelola' || jenis === 'hapus') && SEMUA_IZIN.includes(`${modul}.lihat` as Izin)) izin.push(`${modul}.lihat` as Izin)
    if (!nyala && jenis === 'lihat') izin = izin.filter((y) => !y.startsWith(`${modul}.`))
    return { ...x, izin: SEMUA_IZIN.filter((y) => izin.includes(y)) }
  })

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const isi = { nama: f.nama, keterangan: f.keterangan, izin: f.izin }
    const ok = await aksi.jalankan(() => (f.id ? api.put(`/peran/${f.id}`, isi) : api.post('/peran', isi)))
    if (!ok) return
    beritahu(f.id ? 'Peran diperbarui' : 'Peran dibuat', `${f.nama} · ${f.izin.length} izin`)
    batal()
    await muat()
  }

  const hapus = async (p: Peran) => {
    const ya = await konfirmasi({ judul: `Hapus peran ${p.nama}?`, pesan: 'Peran yang masih dipakai pengguna tidak bisa dihapus.' })
    if (!ya) return
    try {
      await api.del(`/peran/${p.id}`)
      beritahu('Peran dihapus', p.nama)
      if (f.id === p.id) batal()
      await muat()
    } catch (err) {
      aksi.setError((err as Error).message)
    }
  }

  return (
    <section>
      <header className="page-head">
        <h1>Hak Akses</h1>
        <p>Buat peran dan pilih apa saja yang boleh dilakukan. Semua izin dijaga di server, bukan hanya disembunyikan di tampilan.
          {bisa('pengguna.kelola') && <> Peran dipasang ke orang di menu <Link className="tautan" to="/pengguna">Pengguna</Link>.</>}</p>
      </header>

      <div className="hak-grid">
        <div className="panel">
          <h2 className="judul-panel">Daftar peran</h2>
          {error && <p className="pesan-error">{error}</p>}
          {data?.length === 0 ? <Kosong>Belum ada peran.</Kosong> : (
            <ul className="daftar-peran">
              {data?.map((p) => (
                <li key={p.id} className={f.id === p.id ? 'dipilih' : undefined}>
                  <span className="peran-info">
                    <strong>{p.nama}{p.sistem && <span className="label-kuning">Bawaan</span>}</strong>
                    <small>{p.keterangan || '—'}</small>
                    <small className="peran-angka">{p.sistem ? 'Semua izin' : `${p.izin.length} dari ${SEMUA_IZIN.length} izin`} · {p.jumlah_pengguna} pengguna aktif</small>
                  </span>
                  <span className="aksi-baris" style={{ '--jumlah-aksi': p.sistem ? 1 : 3 } as React.CSSProperties}>
                    {!p.sistem && <button type="button" className="tombol-ikon" onClick={() => pilih(p)} title="Ubah" aria-label={`Ubah peran ${p.nama}`}><Ikon nama="ubah" /><span>Ubah</span></button>}
                    <button type="button" className="tombol-ikon" onClick={() => salin(p)} title="Salin jadi peran baru" aria-label={`Salin peran ${p.nama}`}><Ikon nama="salin" /><span>Salin</span></button>
                    {!p.sistem && <button type="button" className="tombol-ikon bahaya" onClick={() => hapus(p)} title="Hapus" aria-label={`Hapus peran ${p.nama}`}><Ikon nama="hapus" /><span>Hapus</span></button>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form ref={formRef} className="form-kartu" onSubmit={simpan}>
          <KartuSet judul={f.id ? `Ubah peran ${f.nama}` : 'Peran baru'}
            ket={f.id ? 'Pengguna dengan peran ini langsung mengikuti izin yang baru.' : 'Mis. Kasir: hanya tukar voucher; Auditor: lihat semua tanpa mengubah.'}>
            <div className="isian-grid">
              <Field label="Nama peran"><input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} required maxLength={50} placeholder="mis. Kasir" /></Field>
              <Field label="Keterangan"><input value={f.keterangan} onChange={(e) => setF({ ...f, keterangan: e.target.value })} maxLength={255} placeholder="Opsional" /></Field>
            </div>
            <div className="matriks-izin">
              {GRUP_IZIN.map((g) => (
                <fieldset key={g.judul}>
                  <legend>{g.judul}</legend>
                  {g.izin.map((x) => (
                    <label key={x.kode} className="centang" title={milik(x.kode) ? undefined : 'Anda sendiri tidak memiliki izin ini'}>
                      <input type="checkbox" checked={f.izin.includes(x.kode)} onChange={(e) => centang(x.kode, e.target.checked)} disabled={!milik(x.kode)} />
                      <span>{x.label}{x.ket && <small>{x.ket}</small>}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
            <Pesan error={aksi.error} />
            <div className="aksi-sebaris">
              <span className="jumlah-izin">{f.izin.length} izin dipilih</span>
              {(f.id || f.nama) && <button type="button" className="btn-kedua" onClick={batal}>Batal</button>}
              <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : f.id ? 'Simpan perubahan' : <><Ikon nama="tambah" />Buat peran</>}</button>
            </div>
          </KartuSet>
        </form>
      </div>
    </section>
  )
}
