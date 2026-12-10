import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import PenangkapError from './components/PenangkapError'
import { AuthProvider } from './lib/auth'
import { NotifikasiProvider } from './lib/notifikasi'
// Carlito = ukuran huruf sama dengan Calibri (invoice); Arimo = sama dengan Arial (kuitansi)
// Nunito: huruf antarmuka gaya Mazer
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import '@fontsource/carlito/400.css'
import '@fontsource/carlito/700.css'
import '@fontsource/arimo/400.css'
import '@fontsource/arimo/400-italic.css'
import '@fontsource/arimo/700.css'
import '@fontsource/arimo/700-italic.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
import './index.css'
// Setelah index.css agar aturan cetak menang atas aturan layar (mis. padding konten)
import './styles/dokumen.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PenangkapError>
      <BrowserRouter>
        <AuthProvider>
          <NotifikasiProvider>
            <App />
          </NotifikasiProvider>
        </AuthProvider>
      </BrowserRouter>
    </PenangkapError>
  </StrictMode>,
)
