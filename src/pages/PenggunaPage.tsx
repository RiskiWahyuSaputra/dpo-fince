import { useRef, useState, type FormEvent } from 'react'
import Ikon from '../components/Ikon'
import { Field, KartuSet, Kosong, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth, type Peran } from '../lib/auth'
import { tanggalPendek } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import { useData } from '../lib/useData'

type BarisPengguna = { id: number; username: string; nama: string; peran: Peran; aktif: number; dibuat_pada: string; login_terakhir: string | null }
type Form = { id: number | null; username: string; nama: string; peran: Peran; aktif: boolean; password: string }

const formKosong = (): Form => ({ id: null, username: '', nama: '', peran: 'staf', aktif: true, password: '' })

/** Hak akses tiap peran; dijaga di server (wajibAdmin), tampilan hanya mengikuti */
const HAK: { fitur: string; admin: boolean; staf: boolean }[] = [
  { fitur: 'Melihat, mencetak, dan mengekspor semua data', admin: true, staf: true },
  { fitur: 'Membuat dan mengubah invoice, kuitansi, tukar voucher', admin: true, staf: true },
  { fitur: 'Menghapus data (masuk tempat sampah)', admin: true, staf: false },
  { fitur: 'Mengubah Template Surat (kop, tanda tangan, rekening)', admin: true, staf: false },
  { fitur: 'Mengelola pengguna dan hak akses', admin: true, staf: false },
  { fitur: 'Riwayat aktivitas, tempat sampah, unduh backup', admin: true, staf: false },
]

const waktu = (s: string | null) => s ? `${tanggalPendek(s.slice(0, 10))} ${s.slice(11, 16)}` : 'Belum pernah'

export default function PenggunaPage() {
  const { pengguna } = useAuth()
  const { data, error, muat } = useData<BarisPengguna[]>('/pengguna')
  const [f, setF] = useState<Form>(formKosong)
  const [lihatPw, setLihatPw] = useState(false)
  const aksi = useAksi()
  const { beritahu } = useNotifikasi()
  const formRef = useRef<HTMLFormElement>(null)
  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const diriSendiri = f.id === pengguna?.id

  const pilih = (u: BarisPengguna) => {
    setF({ id: u.id, username: u.username, nama: u.nama, peran: u.peran, aktif: Boolean(u.aktif), password: '' })
    aksi.setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const batal = () => { setF(formKosong()); aksi.setError('') }

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await aksi.jalankan(async () => {
      if (f.id) await api.put(`/pengguna/${f.id}`, { nama: f.nama, peran: f.peran, aktif: f.aktif, password: f.password })
      else await api.post('/pengguna', { username: f.username, nama: f.nama, peran: f.peran, password: f.password })
    })
    if (!ok) return
    beritahu(f.id ? 'Pengguna diperbarui' : 'Pengguna ditambahkan', `${f.nama} · ${f.peran === 'admin' ? 'Admin' : 'Staf'}`)
    batal()
    await muat()
  }

  const aktif = data?.filter((u) => u.aktif).length ?? 0

  return (
    <section>
      <header className="page-head">
        <h1>Pengguna & Hak Akses</h1>
        <p>Atur siapa saja yang bisa masuk dan apa yang boleh dilakukan. {aktif} pengguna aktif.</p>
      </header>

      <div className="pengguna-grid">
        <form ref={formRef} className="form-kartu" onSubmit={simpan}>
          <KartuSet judul={f.id ? `Ubah ${f.nama || 'pengguna'}` : 'Tambah pengguna'}
            ket={f.id ? 'Kosongkan password bila tidak ingin menggantinya.' : 'Pengguna login dengan username dan password ini.'}>
            <div className="isian-grid">
              <Field label="Username" bantuan={f.id ? 'Username tidak bisa diubah.' : 'Huruf kecil, angka, titik, atau minus.'}>
                <input value={f.username} onChange={(e) => ubah('username', e.target.value.toLowerCase())} disabled={!!f.id} required
                  autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="mis. dinda" />
              </Field>
              <Field label="Nama lengkap"><input value={f.nama} onChange={(e) => ubah('nama', e.target.value)} required placeholder="Dinda Aulia" /></Field>
              <Field label={f.id ? 'Reset password' : 'Password'} lebar bantuan="Minimal 8 karakter.">
                <span className="input-tombol">
                  <input type={lihatPw ? 'text' : 'password'} value={f.password} onChange={(e) => ubah('password', e.target.value)}
                    required={!f.id} minLength={8} autoComplete="new-password" placeholder={f.id ? 'Biarkan kosong' : ''} />
                  <button type="button" className="tombol-ikon" onClick={() => setLihatPw((x) => !x)} aria-label={lihatPw ? 'Sembunyikan password' : 'Tampilkan password'}>
                    <Ikon nama={lihatPw ? 'sembunyi' : 'lihat'} />
                  </button>
                </span>
              </Field>
            </div>
            <fieldset className="pilih-peran">
              <legend>Peran</legend>
              {(['staf', 'admin'] as Peran[]).map((p) => (
                <label key={p} className={f.peran === p ? 'peran-opsi dipilih' : 'peran-opsi'}>
                  <input type="radio" name="peran" value={p} checked={f.peran === p} onChange={() => ubah('peran', p)} disabled={diriSendiri} />
                  <span>
                    <strong>{p === 'admin' ? 'Admin' : 'Staf'}</strong>
                    <small>{p === 'admin' ? 'Semua akses, termasuk hapus dan pengaturan.' : 'Input dan ubah data, tanpa hapus dan pengaturan.'}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {f.id && (
              <label className="centang">
                <input type="checkbox" checked={f.aktif} onChange={(e) => ubah('aktif', e.target.checked)} disabled={diriSendiri} />
                <span>Akun aktif<small>{diriSendiri ? 'Akun Anda sendiri tidak bisa dinonaktifkan atau diturunkan perannya.' : 'Matikan untuk memblokir login tanpa menghapus riwayatnya. Pengguna langsung keluar dari semua perangkat.'}</small></span>
              </label>
            )}
            <Pesan error={aksi.error} />
            <div className="aksi-sebaris">
              {f.id && <button type="button" className="btn-kedua" onClick={batal}>Batal</button>}
              <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : f.id ? 'Simpan perubahan' : <><Ikon nama="tambah" />Tambah pengguna</>}</button>
            </div>
          </KartuSet>
        </form>

        <KartuSet judul="Hak akses per peran" ket="Dijaga di server: staf tidak bisa melakukannya walau mencoba lewat alamat langsung.">
          <div className="tabel-wrap">
            <table className="tabel tabel-hak">
              <thead><tr><th>Fitur</th><th>Admin</th><th>Staf</th></tr></thead>
              <tbody>
                {HAK.map((x) => (
                  <tr key={x.fitur}>
                    <td>{x.fitur}</td>
                    {[x.admin, x.staf].map((v, i) => (
                      <td key={i} className="hak-tanda">{v ? <span className="label-hijau" aria-label="boleh">✓</span> : <span className="label-abu" aria-label="tidak boleh">—</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </KartuSet>
      </div>

      <div className="panel">
        <h2 className="judul-panel">Daftar pengguna</h2>
        {error && <p className="pesan-error">{error}</p>}
        {data?.length === 0 ? <Kosong>Belum ada pengguna.</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead><tr><th>Nama</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {data?.map((u) => (
                  <tr key={u.id} className={u.aktif ? undefined : 'baris-nonaktif'}>
                    <td className="kartu-judul">
                      <span className="penerima-nama">
                        <span className="avatar-kecil" aria-hidden="true">{u.nama.charAt(0).toUpperCase()}</span>
                        <span>{u.nama}{u.id === pengguna?.id && <span className="label-abu label-anda">Anda</span>}<div className="sub mono">@{u.username}</div></span>
                      </span>
                    </td>
                    <td data-label="Peran"><span className={u.peran === 'admin' ? 'label-kuning' : 'label-abu'}>{u.peran === 'admin' ? 'Admin' : 'Staf'}</span></td>
                    <td data-label="Status"><span className={u.aktif ? 'label-hijau' : 'label-merah'}>{u.aktif ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td className="nowrap" data-label="Login terakhir">{waktu(u.login_terakhir)}</td>
                    <td className="kolom-aksi">
                      <button type="button" className="tombol-rincian" onClick={() => pilih(u)}><Ikon nama="ubah" /><span>Ubah</span></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
