import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { updateSession, uploadSession } from '../lib/api'
import { loadTemplateAssets } from '../lib/compose'
import type { CapturedShot } from '../lib/crop'
import type { Template } from '../lib/templates'
import { assignSlots, toggleShot } from '../lib/shotSelection'
import CropEditor from './CropEditor'
import { encodeFrame, frameSlots, type FrameAssets, type EditedShot } from '../lib/photoFrame'
import FramePreview from './FramePreview'
import TetBackdrop from './TetBackdrop'
import './shot-selection.css'

type Draft = { token: string; editKey: string; assets: FrameAssets; shots: EditedShot[] }
let draft: Draft | null = null
// Home clears the booth-only state through this module's public API.
// oxlint-disable-next-line react/only-export-components
export function clearPhotoDraft() { draft = null }

export function ResultEditorAction({token, onSaved}: {token: string; onSaved: () => void}) {
  const [open, setOpen] = useState(false)
  const current = draft
  if (!current || current.token !== token) return null
  return <>
    <button type="button" className="photo-button" onClick={() => setOpen(true)}>Chỉnh ảnh</button>
    {open && <CropEditor assets={current.assets} initialShots={current.shots} onClose={() => setOpen(false)} onSave={async shots => {
      const blob = await encodeFrame(shots, current.assets)
      if (draft !== current) return
      await updateSession(token, current.editKey, blob)
      if (draft !== current) return
      current.shots = shots
      setOpen(false)
      onSaved()
    }} />}
  </>
}

function Thumbnail({shot}: { shot: CapturedShot }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const {source} = shot
    canvas.width = 320
    canvas.height = Math.round(320 * source.height / source.width)
    canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height)
  }, [shot])
  return <canvas ref={ref} aria-hidden="true" />
}

export default function ShotSelection({ template, shots }: {template: Template; shots: CapturedShot[]}) {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<number[]>([])
  const [assets, setAssets] = useState<FrameAssets | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const alive = useRef(false)
  useEffect(() => {
    let cancelled = false
    alive.current = true
    setError('')
    loadTemplateAssets(template).then(data => { if (!cancelled) setAssets(data) }).catch(() => {
      if (!cancelled) setError('Chưa tải được khung. Ảnh bạn chụp vẫn còn ở đây.')
    })
    return () => { cancelled = true; alive.current = false }
  }, [template, loadAttempt])
  const limit = assets ? frameSlots(assets).length : template.kind === 'strip' ? template.photoSlots?.length ?? 6 : 1
  const assigned = useMemo(() => assets ? assignSlots(shots, selected, frameSlots(assets)) : [], [shots, selected, assets])
  const publish = async () => {
    if (!assets || assigned.length !== limit || saving.current) return
    saving.current = true
    setBusy(true); setError('')
    try {
      const blob = await encodeFrame(assigned, assets)
      if (!alive.current) return
      const { token, editKey } = await uploadSession(blob)
      if (!alive.current) return
      draft = { token, editKey, assets, shots: assigned }
      navigate(`/result/${token}`, { replace: true })
    } catch {
      if (alive.current) setError('Chưa lưu được ảnh ghép. Lựa chọn của bạn vẫn còn nguyên.')
    } finally {
      saving.current = false
      if (alive.current) setBusy(false)
    }
  }
  return <main className="photo-selection">
    <TetBackdrop />
    <header className="photo-selection-header"><strong>RBS Photobooth</strong><span>Chụp ảnh / <b>Chọn ảnh</b> / Nhận ảnh</span></header>
    <div className="photo-contact-sheet">
      <section aria-labelledby="pick-heading"><h1 id="pick-heading">Chọn {limit} trong {shots.length} ảnh</h1>
        <p>Bấm vào ảnh để chọn hoặc bỏ chọn. Khung sẽ ghép theo thứ tự chụp.</p>
        <ol className="photo-tiles">{shots.map((shot, i) => {
          const picked = selected.includes(i)
          return <li key={i}><button type="button" aria-label={`Ảnh ${i + 1}`} aria-pressed={picked} disabled={busy || (!picked && selected.length === limit)} onClick={() => {
            setSelected(prev => toggleShot(prev, i, limit)); if (assets) setError('')
          }}>
            <Thumbnail shot={shot} /><span>Ảnh {String(i + 1).padStart(2, '0')}</span>
            {picked && <b className="photo-check" aria-hidden="true">✓</b>}
          </button></li>
        })}</ol>
      </section>
      <aside className="photo-proof"><h2>Xem trước khung</h2>
        <div className="photo-proof-ground">{assets ? <FramePreview assets={assets} shots={assigned} /> : !error && <p role="status">Đang tải khung…</p>}</div>
        <p role="status">Đã chọn <strong>{selected.length} / {limit}</strong> ảnh</p>
        {error && <p className="photo-error" role="alert">{error}</p>}
        {!assets && error ? <button type="button" className="photo-button" onClick={() => setLoadAttempt(i => i + 1)}>Thử tải khung lại</button> :
          <button type="button" className="photo-button photo-primary" disabled={!assets || selected.length !== limit || busy} onClick={publish}>{busy ? 'Đang lưu ảnh…' : error ? 'Thử ghép lại' : 'Ghép ảnh'}</button>}
      </aside>
    </div>
  </main>
}
