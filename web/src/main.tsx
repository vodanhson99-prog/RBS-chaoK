import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './arcade.css'
import './tet-backdrop.css'
import './retro-tet.css'
import './lab-art.css'
import App from './App.tsx'
import { initTheme } from './lib/theme'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
