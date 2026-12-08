import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import SuratPage from './pages/SuratPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/surat" element={<SuratPage />} />
        <Route path="*" element={<Navigate to="/surat" replace />} />
      </Route>
    </Routes>
  )
}
