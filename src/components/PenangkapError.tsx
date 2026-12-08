import { Component, type ReactNode } from 'react'

/** Tampilkan pesan error alih-alih halaman kosong bila ada komponen yang gagal dirender. */
export default class PenangkapError extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="login-wrap">
        <div className="login-card">
          <h1 className="judul-panel">Halaman gagal dimuat</h1>
          <p className="catatan">Muat ulang halaman. Kalau masih muncul, kirim pesan di bawah ini ke pengembang.</p>
          <pre className="pesan-error error-detail">{error.message}</pre>
          <button className="btn-utama" onClick={() => location.reload()}>Muat ulang</button>
        </div>
      </div>
    )
  }
}
