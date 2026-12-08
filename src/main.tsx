import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import PenangkapError from './components/PenangkapError'
import { AuthProvider } from './lib/auth'
// Carlito = ukuran huruf sama dengan Calibri (invoice); Arimo = sama dengan Arial (kuitansi)
// Plus Jakarta Sans: huruf antarmuka; dirancang di Indonesia, angka jelas untuk nominal
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import '@fontsource/carlito/400.css'
import '@fontsource/carlito/700.css'
import '@fontsource/arimo/400.css'
import '@fontsource/arimo/400-italic.css'
import '@fontsource/arimo/700.css'
import '@fontsource/arimo/700-italic.css'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PenangkapError>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </PenangkapError>
  </StrictMode>,
)
