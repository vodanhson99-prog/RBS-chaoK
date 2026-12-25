import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './arcade.css'
import App from './App.tsx'
import './tet.css'
import './tet-backdrop.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
