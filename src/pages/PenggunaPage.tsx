import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Ikon from '../components/Ikon'
import { Field, KartuSet, Kosong, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { tanggalPendek } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import { useData } from '../lib/useData'

type BarisPengguna = {
  id: number; username: string; nama: string; email: string | null; peran_id: number; peran: string | null; peran_sistem: number | null
  aktif: number; punya_password: number; dibuat_pada: string; login_terakhir: string | null
}
type Peran = { id: number; nama: string; keterangan: string; sistem: boolean; izin: string[] }
type Keamanan = { diam_menit: number; password_aktif: boolean; pilihan_diam_menit: number[] }
type StatusLogin = { google: boolean; password: boolean }
type Terkunci = { kunci: string; jenis: 'akunIp' | 'ip' | 'akun'; ip: string | null; akun: string | null; sisa_detik: number }

/** Login yang sedang dikunci karena password salah berulang kali; admin bisa membukanya lebih cepat */
function LoginTerkunci() {
  const { data, muat } = useData<Terkunci[]>('/login-terkunci')
  const { beritahu } = useNotifikasi()
  const aksi = useAksi()
  if (!data) return null
  const buka = async (t: Terkunci) => {
    if (!(await aksi.jalankan(() => api.post('/login-terkunci/buka', { kunci: t.kunci })))) return
    beritahu('Kunci login dibuka', [t.akun && `@${t.akun}`, t.ip].filter(Boolean).join(' · '))
    await muat()
  }
  return (
    <div className="login-terkunci">
      <h3>Login yang dikunci</h3>
      <p>5 kali salah password dari satu perangkat, atau 20 kali dari satu IP, membuat login dikunci 15 menit.</p>
      {data.length === 0 ? <p className="kosong-kecil">Tidak ada yang dikunci saat ini.</p> : (
        <ul>
          {data.map((t) => (
            <li key={t.kunci}>
              <span>
                <strong>{t.akun ? `@${t.akun}` : 'Semua username'}</strong>
                <small>{t.ip ? `dari IP ${t.ip}` : 'dari banyak IP'} · terbuka sendiri dalam {Math.ceil(t.sisa_detik / 60)} menit</small>
              </span>
              <button type="button" className="btn-kecil" onClick={() => buka(t)} disabled={aksi.kirim}><Ikon nama="kunci" />Buka kunci</button>
            </li>
          ))}
        </ul>
      )}
      <Pesan error={aksi.error} />
    </div>
  )
}
type Form = { id: number | null; username: string; nama: string; email: string; peran_id: number; aktif: boolean; password: string; hapus_password: boolean; punya_password: boolean }

const formKosong = (peranId = 0): Form => ({ id: null, username: '', nama: '', email: '', peran_id: peranId, aktif: true, password: '', hapus_password: false, punya_password: false })
const waktu = (s: string | null) => s ? `${tanggalPendek(s.slice(0, 10))} ${s.slice(11, 16)}` : 'Belum pernah'
const labelMenit = (m: number) => (!m ? 'Tidak pernah' : m >= 60 ? `${m / 60} jam` : `${m} menit`)

function KeamananLogin({ google }: { google: boolean }) {
  const { pengguna, muatUlang } = useAuth()
  const { data, muat } = useData<Keamanan>('/keamanan')
  const [f, setF] = useState<{ diam_menit: number; password_aktif: boolean } | null>(null)
  const aksi = useAksi()
  const { beritahu } = useNotifikasi()
  useEffect(() => { if (data) setF({ diam_menit: data.diam_menit, password_aktif: data.password_aktif }) }, [data])
  if (!data || !f) return null
  const berubah = f.diam_menit !== data.diam_menit || f.password_aktif !== data.password_aktif

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    if (!(await aksi.jalankan(() => api.put('/keamanan', f)))) return
    beritahu('Keamanan login disimpan', `Logout otomatis: ${labelMenit(f.diam_menit)}`)
    await Promise.all([muat(), muatUlang()])
  }

  return (
    <form className="form-kartu" onSubmit={simpan}>
      <KartuSet judul="Keamanan login" ket="Berlaku untuk semua pengguna dan dijaga di server.">
        <Field label="Logout otomatis bila tidak aktif" bantuan="Tanpa klik, ketik, atau gulir selama ini, pengguna dikeluarkan. Satu menit sebelumnya muncul peringatan.">
          <select value={f.diam_menit} onChange={(e) => setF({ ...f, diam_menit: Number(e.target.value) })}>
            {data.pilihan_diam_menit.map((m) => <option key={m} value={m}>{m ? `Setelah ${labelMenit(m)}` : 'Tidak pernah (tetap masuk 7 hari)'}</option>)}
          </select>
        </Field>
        <label className="centang">
          <input type="checkbox" checked={!f.password_aktif} onChange={(e) => setF({ ...f, password_aktif: !e.target.checked })}
            disabled={!google || (!pengguna?.email && f.password_aktif)} />
          <span>Hanya boleh masuk dengan Google
            <small>{!google
              ? 'Login Google belum diatur di server (GOOGLE_CLIENT_ID).'
              : !pengguna?.email && f.password_aktif
                ? 'Isi dulu email Google akun Anda sendiri di daftar pengguna agar tidak terkunci.'
                : 'Form username dan password disembunyikan; pengguna tanpa email Google tidak bisa masuk.'}</small>
          </span>
        </label>
        <Pesan error={aksi.error} />
        <div className="aksi-sebaris">
          <button className="btn-utama" disabled={aksi.kirim || !berubah}>{aksi.kirim ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
        <LoginTerkunci />
      </KartuSet>
    </form>
  )
}

export default function PenggunaPage() {
  const { pengguna, bisa } = useAuth()
  const { data, error, muat } = useData<BarisPengguna[]>('/pengguna')
  const { data: daftarPeran } = useData<Peran[]>('/peran')
  const { data: status } = useData<StatusLogin>('/auth/status')
  const peranStaf = daftarPeran?.find((p) => !p.sistem)?.id ?? daftarPeran?.[0]?.id ?? 0
  const [f, setF] = useState<Form>(formKosong)
  const [lihatPw, setLihatPw] = useState(false)
  const aksi = useAksi()
  const { beritahu } = useNotifikasi()
  const formRef = useRef<HTMLFormElement>(null)
  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const diriSendiri = f.id === pengguna?.id
  const peranId = f.peran_id || peranStaf
  const peranDipilih = daftarPeran?.find((p) => p.id === peranId)
  // Hanya peran yang izinnya juga dimiliki pengguna ini yang bisa diberikan (dijaga juga di server)
  const bolehBeri = (p: Peran) => p.izin.every((x) => pengguna?.izin.includes(x as never))

  const pilih = (u: BarisPengguna) => {
    setF({ id: u.id, username: u.username, nama: u.nama, email: u.email ?? '', peran_id: u.peran_id, aktif: Boolean(u.aktif),
      password: '', hapus_password: false, punya_password: Boolean(u.punya_password) })
    aksi.setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const batal = () => { setF(formKosong()); aksi.setError('') }

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const isi = { nama: f.nama, email: f.email.trim(), peran_id: peranId, password: f.password }
    const ok = await aksi.jalankan(async () => {
      if (f.id) await api.put(`/pengguna/${f.id}`, { ...isi, aktif: f.aktif, hapus_password: f.hapus_password })
      else await api.post('/pengguna', { ...isi, username: f.username })
    })
    if (!ok) return
    beritahu(f.id ? 'Pengguna diperbarui' : 'Pengguna ditambahkan', `${f.nama} · ${peranDipilih?.nama ?? ''}`)
    batal()
    await muat()
  }

  const aktif = data?.filter((u) => u.aktif).length ?? 0
  const google = !!status?.google

  return (
    <section>
      <header className="page-head">
        <h1>Pengguna</h1>
        <p>Siapa saja yang bisa masuk, lewat password atau akun Google. {aktif} pengguna aktif.
          {bisa('hak_akses.kelola') && <> Izin tiap peran diatur di <Link className="tautan" to="/hak-akses">Hak Akses</Link>.</>}</p>
      </header>

      <div className="pengguna-grid">
        <form ref={formRef} className="form-kartu" onSubmit={simpan}>
          <KartuSet judul={f.id ? `Ubah ${f.nama || 'pengguna'}` : 'Tambah pengguna'}
            ket={f.id ? 'Kosongkan password bila tidak ingin menggantinya.' : 'Isi password, email Google, atau keduanya.'}>
            <div className="isian-grid">
              <Field label="Username" bantuan={f.id ? 'Username tidak bisa diubah.' : 'Huruf kecil, angka, titik, atau minus.'}>
                <input value={f.username} onChange={(e) => ubah('username', e.target.value.toLowerCase())} disabled={!!f.id} required
                  autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="mis. dinda" />
              </Field>
              <Field label="Nama lengkap"><input value={f.nama} onChange={(e) => ubah('nama', e.target.value)} required placeholder="Dinda Aulia" /></Field>
              <Field label="Email Google (Gmail)" lebar
                bantuan={google ? 'Untuk tombol "Masuk dengan Google". Hanya email yang terdaftar di sini yang bisa masuk.' : 'Disimpan sekarang; tombol Google tampil setelah diatur di server.'}>
                <input type="email" value={f.email} onChange={(e) => ubah('email', e.target.value)} autoComplete="off" autoCapitalize="none"
                  spellCheck={false} placeholder="nama@gmail.com" />
              </Field>
              <Field label={f.id ? 'Reset password' : 'Password'} lebar bantuan={f.id || f.email ? 'Minimal 8 karakter. Boleh kosong bila masuk dengan Google.' : 'Minimal 8 karakter.'}>
                <span className="input-tombol">
                  <input type={lihatPw ? 'text' : 'password'} value={f.password} onChange={(e) => ubah('password', e.target.value)}
                    required={!f.id && !f.email.trim()} minLength={8} autoComplete="new-password" disabled={f.hapus_password}
                    placeholder={f.id ? (f.punya_password ? 'Biarkan kosong' : 'Belum ada password') : ''} />
                  <button type="button" className="tombol-ikon" onClick={() => setLihatPw((x) => !x)} aria-label={lihatPw ? 'Sembunyikan password' : 'Tampilkan password'}>
                    <Ikon nama={lihatPw ? 'sembunyi' : 'lihat'} />
                  </button>
                </span>
              </Field>
            </div>
            <Field label="Peran" bantuan={peranDipilih ? `${peranDipilih.keterangan || ''} ${peranDipilih.sistem ? '' : `${peranDipilih.izin.length} izin.`}`.trim() : undefined}>
              <select value={peranId} onChange={(e) => ubah('peran_id', Number(e.target.value))} disabled={diriSendiri}>
                {daftarPeran?.map((p) => <option key={p.id} value={p.id} disabled={!bolehBeri(p)}>{p.nama}{p.sistem ? ' (semua akses)' : ''}</option>)}
              </select>
            </Field>
            {f.id && (
              <>
                {f.punya_password && f.email.trim() && !f.password && (
                  <label className="centang">
                    <input type="checkbox" checked={f.hapus_password} onChange={(e) => ubah('hapus_password', e.target.checked)} />
                    <span>Matikan login password<small>Pengguna hanya bisa masuk dengan Google ({f.email.trim()}).</small></span>
                  </label>
                )}
                <label className="centang">
                  <input type="checkbox" checked={f.aktif} onChange={(e) => ubah('aktif', e.target.checked)} disabled={diriSendiri} />
                  <span>Akun aktif<small>{diriSendiri ? 'Akun Anda sendiri tidak bisa dinonaktifkan atau diganti perannya.' : 'Matikan untuk memblokir login tanpa menghapus riwayatnya. Pengguna langsung keluar dari semua perangkat.'}</small></span>
                </label>
              </>
            )}
            <Pesan error={aksi.error} />
            <div className="aksi-sebaris">
              {f.id && <button type="button" className="btn-kedua" onClick={batal}>Batal</button>}
              <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : f.id ? 'Simpan perubahan' : <><Ikon nama="tambah" />Tambah pengguna</>}</button>
            </div>
          </KartuSet>
        </form>

        <KeamananLogin google={google} />
      </div>

      <div className="panel">
        <h2 className="judul-panel">Daftar pengguna</h2>
        {error && <p className="pesan-error">{error}</p>}
        {data?.length === 0 ? <Kosong>Belum ada pengguna.</Kosong> : (
          <div className="tabel-wrap">
            <table className="tabel tabel-kartu">
              <thead><tr><th>Nama</th><th>Peran</th><th>Cara masuk</th><th>Status</th><th>Login terakhir</th><th className="kolom-aksi"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>
                {data?.map((u) => (
                  <tr key={u.id} className={u.aktif ? undefined : 'baris-nonaktif'}>
                    <td className="kartu-judul">
                      <span className="penerima-nama">
                        <span className="avatar-kecil" aria-hidden="true">{u.nama.charAt(0).toUpperCase()}</span>
                        <span>{u.nama}{u.id === pengguna?.id && <span className="label-abu label-anda">Anda</span>}<div className="sub mono">@{u.username}</div></span>
                      </span>
                    </td>
                    <td data-label="Peran"><span className={u.peran_sistem ? 'label-kuning' : 'label-abu'}>{u.peran ?? '-'}</span></td>
                    <td data-label="Cara masuk">
                      <span className="cara-masuk">
                        {u.punya_password ? <span>Password</span> : null}
                        {u.email && <span className="mono" title="Masuk dengan Google">Google · {u.email}</span>}
                      </span>
                    </td>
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
