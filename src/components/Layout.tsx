import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useMunculSaatGulir } from '../lib/munculSaatGulir'
import { menu } from '../menu'
import Ikon from './Ikon'
import PengawasSesi from './PengawasSesi'
import PenggantiTema from './PenggantiTema'
import SambutanMasuk from './SambutanMasuk'

function Merek() {
  return (
    <Link to="/dashboard" className="brand">
      <img className="logo-aplikasi" src="/icons/logo.png" alt="" width={34} height={34} />
      <span>
        <strong>DPO Finance</strong>
        <small>Keuangan & voucher</small>
      </span>
    </Link>
  )
}

export default function Layout() {
  const { pengguna, bisa, logout } = useAuth()
  const menuTampil = menu.map((g) => ({ ...g, item: g.item.filter((m) => bisa(...m.izin)) })).filter((g) => g.item.length)
  const [buka, setBuka] = useState(false)
  const lokasi = useLocation()
  const tombolTutup = useRef<HTMLButtonElement>(null)
  useMunculSaatGulir(lokasi.pathname)

  // Di ponsel sidebar adalah laci: tutup setelah pindah halaman, dengan Esc, atau ketuk di luar
  useEffect(() => setBuka(false), [lokasi.pathname])
  useEffect(() => {
    if (!buka) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setBuka(false)
    document.addEventListener('keydown', esc)
    document.body.classList.add('laci-terbuka')
    tombolTutup.current?.focus()
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.classList.remove('laci-terbuka')
    }
  }, [buka])

  const inisial = (pengguna?.nama ?? '?').trim().charAt(0).toUpperCase()

  return (
    <div className="shell">
      <header className="bilah-atas">
        <button className="btn-menu" aria-expanded={buka} aria-controls="sidebar" aria-label="Buka menu" onClick={() => setBuka(true)}>
          <Ikon nama="menu" />
        </button>
        <Merek />
      </header>

      <div className={buka ? 'tirai tampil' : 'tirai'} onClick={() => setBuka(false)} aria-hidden="true" />

      <aside id="sidebar" className={buka ? 'sidebar terbuka' : 'sidebar'} aria-label="Navigasi">
        <div className="sidebar-kepala">
          <Merek />
          <PenggantiTema />
          <button ref={tombolTutup} className="btn-tutup" onClick={() => setBuka(false)} aria-label="Tutup menu">
            <Ikon nama="tutup" />
          </button>
        </div>
        <nav aria-label="Menu utama">
          {menuTampil.map((g) => (
            <div key={g.judul} className="nav-grup" role="group" aria-labelledby={`nav-${g.judul}`}>
              <span className="nav-judul" id={`nav-${g.judul}`}>{g.judul}</span>
              {g.item.map((m) => (
                <NavLink key={m.path} to={m.path} className="nav-link">
                  <Ikon nama={m.ikon} />
                  {m.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-kaki">
          <Link to="/akun" className="akun" title="Akun & ganti password">
            <span className="inisial" aria-hidden="true">{inisial}</span>
            <span>
              <strong>{pengguna?.nama}</strong>
              <small>{pengguna?.peran} · Akun saya</small>
            </span>
          </Link>
          <button className="btn-keluar" onClick={() => logout()} title="Keluar" aria-label="Keluar">
            <Ikon nama="keluar" />
          </button>
        </div>
      </aside>

      <main className="content" data-rute={lokasi.pathname}>
        <Outlet />
      </main>
      <PengawasSesi />
      <SambutanMasuk />
    </div>
  )
}
