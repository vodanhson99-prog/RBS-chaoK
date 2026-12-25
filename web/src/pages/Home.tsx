import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { TEMPLATES } from '../lib/templates'
import { clearPhotoDraft } from '../components/ShotSelection'
import { RemotePairing } from './Remote'
import TetBackdrop from '../components/TetBackdrop'
import './home-redesign.css'

export default function Home() {
  useEffect(() => { clearPhotoDraft() }, [])
  return <main className="frame-menu">
    <TetBackdrop />
    <header><strong>RBS Photobooth</strong><span>Robotics Sóc Sơn · Chào K42</span></header>
    <section aria-labelledby="choose-frame">
      <h1 id="choose-frame">Chọn khung ảnh</h1><p>Chạm vào khung bạn thích để mở camera.</p>
      <div className="frame-options">{TEMPLATES.filter(t => t.kind === 'strip').map(t => {
        const n = t.photoSlots?.length ?? 6
        return <Link to={`/booth/${t.id}`} key={t.id} onClick={event => {
          if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && document.fullscreenEnabled && !document.fullscreenElement) {
            void document.documentElement.requestFullscreen().catch(() => { /* Browser may allow viewport mode only. */ })
          }
        }}><img src={t.src} alt="" /><strong>{t.name}</strong><span>Chụp {2*n} tấm · Chọn {n} ảnh</span></Link>
      })}</div>
    </section>
    <footer><RemotePairing /></footer>
  </main>
}
