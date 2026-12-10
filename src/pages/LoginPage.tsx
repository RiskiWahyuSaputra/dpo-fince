import { useState, type FormEvent, type KeyboardEvent } from 'react'
import Ikon, { type NamaIkon } from '../components/Ikon'
import PenggantiTema from '../components/PenggantiTema'
import { useAuth } from '../lib/auth'

const FITUR: { ikon: NamaIkon; judul: string; teks: string }[] = [
  { ikon: 'invoice', judul: 'Invoice & kasbon', teks: 'Nomor otomatis, cicilan angsuran, siap cetak dengan kop surat.' },
  { ikon: 'kuitansi', judul: 'Kuitansi', teks: 'Terhubung ke invoice, sisa tagihan terhitung sendiri.' },
  { ikon: 'voucher', judul: 'Tukar voucher', teks: 'Laba admin fee langsung masuk rekap bulanan.' },
  { ikon: 'excel', judul: 'Ekspor rekap', teks: 'Excel dan PDF per bulan atau setahun penuh.' },
]
const TAHUN = new Date().getFullYear()

export default function LoginPage() {
  const { login } = useAuth()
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

          {error && <p className="login-error" role="alert"><Ikon nama="peringatan" />{error}</p>}

          <label className="field">
            <span>Username</span>
            <span className="input-ikon">
              <Ikon nama="pengguna" />
              <input autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Masukkan username"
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

          <button className="btn-utama btn-masuk" disabled={kirim}>
            {kirim ? <><span className="pemutar" aria-hidden="true" />Memeriksa…</> : <>Masuk<Ikon nama="masuk" /></>}
          </button>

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
