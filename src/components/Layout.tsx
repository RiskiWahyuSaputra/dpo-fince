import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { menu } from '../menu'

export default function Layout() {
  const { pengguna, logout } = useAuth()
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>DPO Fince</span>
        </div>
        <nav aria-label="Menu utama">
          {menu.map((m) =>
            'grup' in m ? (
              <div key={m.grup} className="nav-grup">{m.grup}</div>
            ) : (
              <NavLink key={m.path} to={m.path} className="nav-link">
                {m.label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="sidebar-kaki">
          <Link to="/akun" title="Akun & ganti password">{pengguna?.nama}</Link>
          <button className="btn-teks" onClick={logout}>Keluar</button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
