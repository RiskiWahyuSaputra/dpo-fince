import { NavLink, Outlet } from 'react-router-dom'
import { menu } from '../menu'

export default function Layout() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>DPO Fince</span>
        </div>
        <nav aria-label="Menu utama">
          {menu.map((m) => (
            <NavLink key={m.path} to={m.path} className="nav-link">
              {m.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
