import { useState, type FormEvent } from 'react'
import { Field, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

export default function AkunPage() {
  const { pengguna } = useAuth()
  const [f, setF] = useState({ lama: '', baru: '', ulang: '' })
  const [sukses, setSukses] = useState('')
  const aksi = useAksi()

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    setSukses('')
    if (f.baru !== f.ulang) return aksi.setError('Ulangi password baru tidak sama.')
    if (await aksi.jalankan(() => api.post('/auth/ganti-password', { lama: f.lama, baru: f.baru }))) {
      setF({ lama: '', baru: '', ulang: '' })
      setSukses('Password berhasil diganti.')
    }
  }

  return (
    <section>
      <header className="page-head">
        <h1>Akun</h1>
        <p>Masuk sebagai {pengguna?.nama} ({pengguna?.username}).</p>
      </header>
      <form className="panel form-sempit" onSubmit={simpan}>
        <h2 className="judul-panel">Ganti password</h2>
        <Field label="Password lama"><input type="password" autoComplete="current-password" value={f.lama} onChange={(e) => setF({ ...f, lama: e.target.value })} required /></Field>
        <Field label="Password baru (minimal 8 karakter)"><input type="password" autoComplete="new-password" minLength={8} value={f.baru} onChange={(e) => setF({ ...f, baru: e.target.value })} required /></Field>
        <Field label="Ulangi password baru"><input type="password" autoComplete="new-password" value={f.ulang} onChange={(e) => setF({ ...f, ulang: e.target.value })} required /></Field>
        <div className="form-aksi">
          <button className="btn-utama" disabled={aksi.kirim}>Simpan password</button>
          <Pesan error={aksi.error} sukses={sukses} />
        </div>
      </form>
    </section>
  )
}
