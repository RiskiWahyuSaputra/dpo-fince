import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { useAuth } from './lib/auth'
import AkunPage from './pages/AkunPage'
import CashInPage from './pages/CashInPage'
import DokumenPage from './pages/DokumenPage'
import ImporPage from './pages/ImporPage'
import KemitraanDetail from './pages/KemitraanDetail'
import KemitraanForm from './pages/KemitraanForm'
import KemitraanPage from './pages/KemitraanPage'
import LoginPage from './pages/LoginPage'
import MasterPage from './pages/MasterPage'
import RekapPage from './pages/RekapPage'
import SuratPage from './pages/SuratPage'
import TemplatePage from './pages/TemplatePage'

export default function App() {
  const { pengguna, memuat } = useAuth()
  if (memuat) return <div className="memuat-layar">Memuat…</div>
  if (!pengguna) return <LoginPage />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/kemitraan" element={<KemitraanPage />} />
        <Route path="/kemitraan/baru" element={<KemitraanForm />} />
        <Route path="/kemitraan/:id" element={<KemitraanDetail />} />
        <Route path="/kemitraan/:id/ubah" element={<KemitraanForm />} />
        <Route path="/kemitraan/:id/dokumen/:jenis" element={<DokumenPage />} />
        <Route path="/cash-in" element={<CashInPage />} />
        <Route path="/rekap" element={<RekapPage />} />
        <Route path="/template" element={<TemplatePage />} />
        <Route path="/impor" element={<ImporPage />} />
        <Route path="/akun" element={<AkunPage />} />
        <Route path="/master" element={<MasterPage />} />
        <Route path="/surat" element={<SuratPage />} />
        <Route path="*" element={<Navigate to="/kemitraan" replace />} />
      </Route>
    </Routes>
  )
}
