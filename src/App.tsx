import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { useAuth } from './lib/auth'
import AkunPage from './pages/AkunPage'
import DashboardPage from './pages/DashboardPage'
import InvoiceForm from './pages/InvoiceForm'
import InvoicePage from './pages/InvoicePage'
import KuitansiForm from './pages/KuitansiForm'
import KuitansiPage from './pages/KuitansiPage'
import LoginPage from './pages/LoginPage'
import PengaturanPage from './pages/PengaturanPage'
import PenggunaPage from './pages/PenggunaPage'
import RiwayatPage from './pages/RiwayatPage'
import TukarVoucherForm from './pages/TukarVoucherForm'
import TukarVoucherPage from './pages/TukarVoucherPage'

export default function App() {
  const { pengguna, admin, memuat } = useAuth()
  // Halaman khusus admin; staf diarahkan ke dashboard
  const khususAdmin = (el: React.ReactNode) => (admin ? el : <Navigate to="/dashboard" replace />)
  if (memuat) return <div className="memuat-layar">Memuat…</div>
  if (!pengguna) return <LoginPage />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/invoice" element={<InvoicePage />} />
        <Route path="/invoice/baru" element={<InvoiceForm />} />
        <Route path="/invoice/:id" element={<InvoicePage />} />
        <Route path="/invoice/:id/ubah" element={<InvoiceForm />} />
        <Route path="/kuitansi" element={<KuitansiPage />} />
        <Route path="/kuitansi/baru" element={<KuitansiForm />} />
        <Route path="/kuitansi/:id" element={<KuitansiPage />} />
        <Route path="/kuitansi/:id/ubah" element={<KuitansiForm />} />
        <Route path="/tukar-voucher" element={<TukarVoucherPage />} />
        <Route path="/tukar-voucher/baru" element={<TukarVoucherForm />} />
        <Route path="/tukar-voucher/:id/ubah" element={<TukarVoucherForm />} />
        <Route path="/template-surat" element={khususAdmin(<PengaturanPage />)} />
        <Route path="/pengguna" element={khususAdmin(<PenggunaPage />)} />
        <Route path="/riwayat" element={khususAdmin(<RiwayatPage />)} />
        <Route path="/pengaturan" element={<Navigate to="/template-surat" replace />} />
        <Route path="/akun" element={<AkunPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
