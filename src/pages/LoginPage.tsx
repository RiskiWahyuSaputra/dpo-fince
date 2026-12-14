import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import Ikon, { type NamaIkon } from '../components/Ikon'
import PenggantiTema from '../components/PenggantiTema'
import { api } from '../lib/api'
import { tandaiBaruMasuk, useAuth } from '../lib/auth'

const FITUR: { ikon: NamaIkon; judul: string; teks: string }[] = [
  { ikon: 'invoice', judul: 'Invoice & kasbon', teks: 'Nomor otomatis, cicilan angsuran, siap cetak dengan kop surat.' },
  { ikon: 'kuitansi', judul: 'Kuitansi', teks: 'Terhubung ke invoice, sisa tagihan terhitung sendiri.' },
  { ikon: 'voucher', judul: 'Tukar voucher', teks: 'Laba admin fee langsung masuk rekap bulanan.' },
  { ikon: 'excel', judul: 'Ekspor rekap', teks: 'Excel dan PDF per bulan atau setahun penuh.' },
]
const TAHUN = new Date().getFullYear()

/** Pesan dari alamat /?login=... setelah kembali dari Google */
const PESAN_GOOGLE: Record<string, string> = {
  tidak_terdaftar: 'Akun Google itu belum didaftarkan. Minta admin menambahkan email Anda di menu Pengguna.',
  nonaktif: 'Akun ini sudah dinonaktifkan. Hubungi admin.',
  dibatalkan: 'Masuk dengan Google dibatalkan.',
  kedaluwarsa: 'Waktu masuk dengan Google habis. Silakan coba lagi.',
  google_belum_diatur: 'Masuk dengan Google belum diatur di server.',
  gagal: 'Masuk dengan Google gagal. Silakan coba lagi.',
}

function IkonGoogle() {
  return (
    <svg className="logo-google" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export default function LoginPage() {
  const { login, pesanKeluar } = useAuth()
  const [status, setStatus] = useState<{ google: boolean; password: boolean }>({ google: false, password: true })
  const [pesanGoogle] = useState(() => PESAN_GOOGLE[new URLSearchParams(window.location.search).get('login') ?? ''] ?? '')
  useEffect(() => {
    api.get<{ google: boolean; password: boolean }>('/auth/status').then(setStatus, () => {})
    // Bersihkan ?login=... dari alamat agar pesan tidak muncul lagi saat dimuat ulang
    if (window.location.search.includes('login=')) window.history.replaceState(null, '', window.location.pathname)
  }, [])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [lihatPassword, setLihatPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [error, setError] = useState('')
  const [kirim, setKirim] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setKirim(true)
    try {
      await login(username, password)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setKirim(false)
    }
  }
  const cekCapsLock = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'))

  return (
    <div className="login-wrap">
      <PenggantiTema />
      <main className="login-kolom">
        <form className="login-card" onSubmit={submit}>
          <div className="brand">
            <img className="logo-aplikasi" src="/icons/logo.png" alt="" width={42} height={42} />
            <span><strong>DPO Finance</strong><small>Keuangan & voucher</small></span>
          </div>

          <div className="login-judul">
            <h1>Selamat datang</h1>
            <p>Masuk untuk mengelola invoice, kuitansi, dan tukar voucher.</p>
          </div>

          {(error || pesanGoogle) && <p className="login-error" role="alert"><Ikon nama="peringatan" />{error || pesanGoogle}</p>}
          {!error && !pesanGoogle && pesanKeluar && <p className="login-info" role="status"><Ikon nama="jam" />{pesanKeluar}</p>}

          {status.google && (
            <>
              <a className="btn-google" href="/api/auth/google" onClick={tandaiBaruMasuk}><IkonGoogle />Masuk dengan Google</a>
              {status.password && <div className="pemisah-atau"><span>atau dengan username</span></div>}
            </>
          )}

          {status.password && <>
          <label className="field">
            <span>Username atau email</span>
            <span className="input-ikon">
              <Ikon nama="pengguna" />
              <input autoFocus={!status.google} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Username atau email"
                value={username} onChange={(e) => setUsername(e.target.value)} required />
            </span>
          </label>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <span className="input-ikon">
              <Ikon nama="kunci" />
              <input id="login-password" type={lihatPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Masukkan password"
                value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={cekCapsLock} onKeyDown={cekCapsLock} required
                aria-describedby={capsLock ? 'caps-lock' : undefined} />
              <button type="button" className="tombol-mata" onClick={() => setLihatPassword((v) => !v)}
                aria-label={lihatPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={lihatPassword}>
                <Ikon nama={lihatPassword ? 'sembunyi' : 'lihat'} />
              </button>
            </span>
            {capsLock && <small id="caps-lock" className="caps-lock"><Ikon nama="peringatan" />Caps Lock aktif</small>}
          </div>

          <button className={status.google ? 'btn-kedua btn-masuk' : 'btn-utama btn-masuk'} disabled={kirim}>
            {kirim ? <><span className="pemutar" aria-hidden="true" />Memeriksa…</> : <>Masuk<Ikon nama="masuk" /></>}
          </button>
          </>}

          <p className="login-aman"><Ikon nama="perisai" />Khusus pengguna terdaftar. Hubungi admin bila lupa password.</p>
        </form>
        <footer className="login-kaki">© {TAHUN} DPO Finance</footer>
      </main>

      <aside className="login-panel" aria-label="Tentang DPO Finance">
        <div className="login-panel-isi">
          <span className="login-lencana">Administrasi keuangan</span>
          <h2>Semua dokumen keuangan, rapi di satu tempat.</h2>
          <p>Buat, cetak, dan rekap invoice, kuitansi, serta tukar saldo voucher tanpa spreadsheet terpisah.</p>
          <ul className="login-fitur">
            {FITUR.map((f) => (
              <li key={f.judul}>
                <span className="login-fitur-ikon"><Ikon nama={f.ikon} /></span>
                <span><strong>{f.judul}</strong>{f.teks}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
