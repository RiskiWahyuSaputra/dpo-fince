import { useState, type FormEvent } from 'react'
import PenggantiTema from '../components/PenggantiTema'
import { useAuth } from '../lib/auth'

export default function LoginPage() {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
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

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">
          <img src="/favicon.svg" alt="" width={40} height={40} />
          <span><strong>DPO Finance</strong><small>Invoice & kuitansi</small></span>
        </div>
        <h1>Masuk.</h1>
        <p className="sambutan">Masuk dengan akun admin untuk membuat invoice dan kuitansi.</p>
        <label className="field">
          <span>Username</span>
          <input autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="pesan-error" role="alert">{error}</p>}
        <button className="btn-utama" disabled={kirim}>{kirim ? 'Masuk…' : 'Masuk'}</button>
        <PenggantiTema />
      </form>
      <div className="login-panel" aria-hidden="true" />
    </div>
  )
}
