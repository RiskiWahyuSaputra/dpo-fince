import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { useAuth } from './lib/auth'
import LoginPage from './pages/LoginPage'
import MasterPage from './pages/MasterPage'
import SuratPage from './pages/SuratPage'

export default function App() {
  const { pengguna, memuat } = useAuth()
  if (memuat) return <div className="memuat-layar">Memuat…</div>
  if (!pengguna) return <LoginPage />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/master" element={<MasterPage />} />
        <Route path="/surat" element={<SuratPage />} />
        <Route path="*" element={<Navigate to="/surat" replace />} />
      </Route>
    </Routes>
  )
}
