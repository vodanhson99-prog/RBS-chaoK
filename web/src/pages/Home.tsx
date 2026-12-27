import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PixelTitle from '../components/PixelTitle'
import TetBackdrop from '../components/TetBackdrop'
import './frame-library.css'
import { loadTemplateAssets } from '../lib/compose'
import { TEMPLATES } from '../lib/templates'
import { listFrames } from '../lib/frameCatalog'
import { setTheme, type Theme } from '../lib/theme'
import './theme-picker.css'
import { RemotePairing } from './Remote'

export default function Home() {
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [frames, setFrames] = useState(TEMPLATES)
  const [lastFrame, setLastFrame] = useState(() => {
    try { return sessionStorage.getItem('rbs:last-frame') } catch { return null }
  })

  useEffect(() => {
    const controller = new AbortController()
    void listFrames(controller.signal).then(async catalog => {
      if (controller.signal.aborted) return
      setFrames(catalog)
      // ponytail: previews load in order to bound decoding memory; add a small pool if events use many frames.
      for (const frame of catalog) {
        if (controller.signal.aborted) break
        try {
          const src = frame.photoSlotMode === 'alpha' ? frame.src : (await loadTemplateAssets(frame)).overlay.toDataURL('image/png')
          if (!controller.signal.aborted) setPreviews(p => ({ ...p, [frame.id]: src }))
        } catch { if (!controller.signal.aborted) setPreviews(p => ({ ...p, [frame.id]: '' })) }
      }
    }).catch(() => {})
    return () => controller.abort()
  }, [])

  const activeTemplates = frames.filter((template) => template.kind === 'strip')

  function markFrame(id: string) {
    setLastFrame(id)
    try { sessionStorage.setItem('rbs:last-frame', id) } catch { /* Optional visual marker only. */ }
  }

  return (
    <main className="booth-pixel home-pixel">
      <div className="sky-deco" aria-hidden="true" />
      <TetBackdrop />
      <div className="sparkles" aria-hidden="true">
        <span className="sp star" style={{ left: '8%', top: '18%' }}>+</span>
        <span className="sp heart" style={{ left: '18%', top: '28%' }}>♥</span>
        <span className="sp star" style={{ left: '72%', top: '14%' }}>+</span>
        <span className="sp heart" style={{ left: '88%', top: '24%' }}>♥</span>
        <span className="sp star" style={{ left: '6%', top: '62%' }}>+</span>
        <span className="sp heart" style={{ left: '92%', top: '58%' }}>♥</span>
      </div>

      <div className="theme-picker" role="radiogroup" aria-label="Giao diện">
        {(['tet', 'lab'] as const).map((theme: Theme) => (
          <label key={theme}>
            <input type="radio" name="booth-theme" value={theme}
              defaultChecked={(document.documentElement.dataset.theme ?? 'tet') === theme}
              onChange={() => setTheme(theme)} />
            <span>{theme === 'tet' ? 'Tết' : 'RBS Lab'}</span>
          </label>
        ))}
      </div>
      <header className="booth-hero">
        <PixelTitle text="RBS PUBLIC PHOTOBOOTH" />
      </header>

      <div className="booth-layout">
        <section className="win main-win">
          <header className="win-bar">SELECT FRAME</header>
          <div className="win-body frame-library">
            <RemotePairing />
            <div className="frame-panel is-strip">
              <div className="frame-panel-heading">
                <h2 id="frame-library-title">PHOTO STRIPS</h2>
                <span>{activeTemplates.length} frames</span>
              </div>

              <div className="frame-grid" role="region" aria-labelledby="frame-library-title">
                {activeTemplates.map((template) => (
                  <Link key={template.id} className="card frame-card" to={`/booth/${template.id}`}
                    data-selected={lastFrame === template.id || undefined}
                    onClick={() => markFrame(template.id)}>
                    <div className={`thumb ${template.kind}`}>
                      {previews[template.id] ? <img src={previews[template.id]} alt="" onError={() => setPreviews(p => ({ ...p, [template.id]: '' }))} />
                        : <span>{previews[template.id] === '' ? 'Không tải được ảnh khung' : 'Loading…'}</span>}
                      {lastFrame === template.id && <span className="frame-check" role="img" aria-label="Last selected">
                        <svg viewBox="0 0 12 10" aria-hidden="true"><path fill="currentColor" d="M0 4h2v2h2v2h2V6h2V4h2V2h2V0H9v2H7v2H5v2H4V4H2V2H0z" /></svg>
                      </span>}
                    </div>
                    <div className="meta">
                      <strong>{template.name}</strong>
                      <span>{template.photoSlots?.length ?? 6} shots</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="cloud-band" aria-hidden="true" />
    </main>
  )
}
