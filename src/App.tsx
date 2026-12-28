import { useEffect } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import Layout from './components/Layout'
import { useAuth } from './lib/auth'
import type { Izin } from './lib/izin'
import { menu } from './menu'
import HakAksesPage from './pages/HakAksesPage'
import AkunPage from './pages/AkunPage'
import DashboardPage from './pages/DashboardPage'
import InvoiceForm from './pages/InvoiceForm'
import InvoicePage from './pages/InvoicePage'
import KuitansiForm from './pages/KuitansiForm'
import KuitansiPage from './pages/KuitansiPage'
import LoginPage from './pages/LoginPage'
import PengaturanPage from './pages/PengaturanPage'
import PenggunaPage from './pages/PenggunaPage'
import PengeluaranForm from './pages/PengeluaranForm'
import PengeluaranPage from './pages/PengeluaranPage'
import PerjalananPage from './pages/PerjalananPage'
import RiwayatPage from './pages/RiwayatPage'
import TukarVoucherForm from './pages/TukarVoucherForm'
import TukarVoucherPage from './pages/TukarVoucherPage'

export default function App() {
  const { pengguna, bisa, memuat } = useAuth()
  // Tutup layar pembuka (index.html) setelah status login diketahui
  useEffect(() => { if (!memuat) window.tutupSplash?.() }, [memuat])
  if (memuat) return <div className="memuat-layar">Memuat…</div>
  if (!pengguna) return <LoginPage />

  // Halaman pertama yang boleh dibuka (biasanya Dashboard)
  const awal = menu.flatMap((g) => g.item).find((m) => bisa(...m.izin))?.path ?? '/akun'
  // Halaman tanpa izin diarahkan ke halaman awal
  const jaga = (el: React.ReactNode, ...izin: Izin[]) => (bisa(...izin) ? el : <Navigate to={awal} replace />)

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/dashboard" element={jaga(<DashboardPage />, 'dashboard.lihat')} />
        <Route path="/invoice" element={jaga(<InvoicePage />, 'invoice.lihat')} />
        <Route path="/invoice/baru" element={jaga(<InvoiceForm />, 'invoice.kelola')} />
        <Route path="/invoice/:id" element={jaga(<InvoicePage />, 'invoice.lihat')} />
        <Route path="/invoice/:id/ubah" element={jaga(<InvoiceForm />, 'invoice.kelola')} />
        <Route path="/kuitansi" element={jaga(<KuitansiPage />, 'kuitansi.lihat')} />
        <Route path="/kuitansi/baru" element={jaga(<KuitansiForm />, 'kuitansi.kelola')} />
        <Route path="/kuitansi/:id" element={jaga(<KuitansiPage />, 'kuitansi.lihat')} />
        <Route path="/kuitansi/:id/ubah" element={jaga(<KuitansiForm />, 'kuitansi.kelola')} />
        <Route path="/tukar-voucher" element={jaga(<TukarVoucherPage />, 'voucher.lihat')} />
        <Route path="/tukar-voucher/baru" element={jaga(<TukarVoucherForm />, 'voucher.kelola')} />
        <Route path="/tukar-voucher/:id/ubah" element={jaga(<TukarVoucherForm />, 'voucher.kelola')} />
        {/* key per buku: pindah Lion <-> Universal memulai halaman dari awal (filter, antrean unggah) */}
        <Route path="/pengeluaran" element={jaga(<PengeluaranPage key="lion" buku="lion" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran/baru" element={jaga(<PengeluaranForm key="lion" buku="lion" />, 'pengeluaran.kelola')} />
        <Route path="/pengeluaran/:id" element={jaga(<PengeluaranForm key="lion" buku="lion" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran/:id/ubah" element={jaga(<PengeluaranForm key="lion" buku="lion" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-universal" element={jaga(<PengeluaranPage key="universal" buku="universal" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-universal/baru" element={jaga(<PengeluaranForm key="universal" buku="universal" />, 'pengeluaran.kelola')} />
        <Route path="/pengeluaran-universal/:id" element={jaga(<PengeluaranForm key="universal" buku="universal" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-universal/:id/ubah" element={jaga(<PengeluaranForm key="universal" buku="universal" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-vacation" element={jaga(<PerjalananPage />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-vacation/tujuan/:pj" element={jaga(<IsiPerjalanan />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-vacation/baru" element={jaga(<PengeluaranForm key="vacation" buku="vacation" />, 'pengeluaran.kelola')} />
        <Route path="/pengeluaran-vacation/:id" element={jaga(<PengeluaranForm key="vacation" buku="vacation" />, 'pengeluaran.lihat')} />
        <Route path="/pengeluaran-vacation/:id/ubah" element={jaga(<PengeluaranForm key="vacation" buku="vacation" />, 'pengeluaran.lihat')} />
        <Route path="/template-surat" element={jaga(<PengaturanPage />, 'template.kelola')} />
        <Route path="/pengguna" element={jaga(<PenggunaPage />, 'pengguna.kelola')} />
        <Route path="/hak-akses" element={jaga(<HakAksesPage />, 'hak_akses.kelola')} />
        <Route path="/riwayat" element={jaga(<RiwayatPage />, 'riwayat.lihat', 'sampah.kelola', 'backup.unduh')} />
        <Route path="/pengaturan" element={<Navigate to="/template-surat" replace />} />
        <Route path="/akun" element={<AkunPage />} />
        <Route path="*" element={<Navigate to={awal} replace />} />
      </Route>
    </Routes>
  )
}

/** Pengeluaran satu perjalanan vacation; key per perjalanan agar filter mulai dari awal */
function IsiPerjalanan() {
  const { pj = 'lepas' } = useParams()
  return <PengeluaranPage key={`vacation-${pj}`} buku="vacation" perjalanan={pj} />
}

declare global {
  interface Window {
    /** Dari index.html: memudarkan layar pembuka */
    tutupSplash?: () => void
  }
}
