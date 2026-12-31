import { useEffect, useState } from 'react'
import PixelScene from './PixelScene'
import DitherTransition, { browserNavigate, ditherNavigate, useScrollReveal } from './DitherTransition'
import './PixelLobby.css'

type Theme = 'tet' | 'lab'
const themeKey = 'rbs-booth-pixel-theme'

export default function WelcomePage() {
  const [theme, setTheme] = useState<Theme>('tet')
  useScrollReveal()
  useEffect(() => {
    try { const saved = localStorage.getItem(themeKey); if (saved === 'lab' || saved === 'tet') setTheme(saved) } catch { /* optional preference */ }
    void fetch('/api/booth/ready').then(response => response.json()).then(settings => { if (settings.welcomeEnabled === false) window.location.replace('/booth') }).catch(() => {})
  }, [])
  function changeTheme(value: Theme) {
    setTheme(value)
    try { localStorage.setItem(themeKey, value) } catch { /* optional preference */ }
  }
  return <main className="pixel-lobby welcome-page" data-theme={theme} aria-labelledby="welcome-title">
    <div className="pixel-edge" aria-hidden="true" />
    <div className="welcome-shell">
      <div className="booth-theme" role="group" aria-label="Giao diện">{(['tet', 'lab'] as const).map(value => <button key={value} type="button" aria-pressed={theme === value} onClick={() => changeTheme(value)}>{value === 'tet' ? 'Tết' : 'LAB RBS'}</button>)}</div>
      <section className="pixel-window welcome-screen" aria-labelledby="welcome-title">
        <div className="welcome-copy m-stagger"><p className="welcome-signal">RBS / PHOTOBOOTH</p><h1 id="welcome-title">Ảnh nhóm,<br />một cú chớp.</h1><p>Chọn khung, vào dáng, mang ảnh về điện thoại.</p><button type="button" className="primary welcome-cta" onClick={() => ditherNavigate('/booth')}>Let’s go!</button><p className="welcome-hint">Bấm để vào chọn khung</p></div>
        <div className="hero-scene m-settle"><PixelScene theme={theme} /></div>
      </section>
    </div>
    <DitherTransition onNavigate={browserNavigate} />
  </main>
}
