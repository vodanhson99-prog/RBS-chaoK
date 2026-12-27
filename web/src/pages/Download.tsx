import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchPhotoCount, fetchSession, photoPackUrl } from '../lib/api'
import { usePickupPhoto } from '../lib/usePickupPhoto'
import PickupStickers from '../components/PickupStickers'
import './download.css'

export default function Download() {
  const { token = '' } = useParams()
  const [attempt, retry] = useState(0)
  // Never show the preceding guest's preview or actions while this URL loads.
  return <Pickup key={`${token}:${attempt}`} token={token} retry={() => retry(n => n + 1)} />
}

function Pickup({ token, retry }: { token: string; retry: () => void }) {
  const photo = usePickupPhoto(token, 0)
  const [expires, setExpires] = useState('')
  const [sessionError, setSessionError] = useState('')
  const [count, setCount] = useState<number | null>(null)
  const [shareError, setShareError] = useState(false)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    fetchSession(token).then(meta => {
      if (!signal.aborted) setExpires(meta.expiresAt || 'unknown')
    }).catch(() => { if (!signal.aborted) setSessionError('Không mở được liên kết. Ảnh có thể đã hết hạn.') })
    fetchPhotoCount(token, signal).then(n => { if (!signal.aborted) setCount(n) })
      .catch(() => { if (!signal.aborted) setCount(-1) })
    return () => controller.abort()
  }, [token])
  const error = sessionError || (photo === null ? 'Chưa tải được ảnh. Kiểm tra kết nối rồi thử lại.' : '')
  const ready = !error && expires && photo
  const date = new Date(expires)
  return (
    <main className="booth-pixel result-pixel guest-pickup">
      <div className="sky-deco" aria-hidden="true" />
      <header className="booth-hero"><h1 className="pixel-title">Tải ảnh của bạn</h1></header>
      <div className="booth-layout download-layout"><section className="win main-win">
        <header className="win-bar"><span>Ảnh photobooth</span><span className="win-dots" aria-hidden="true"><i /><i /><i /></span></header>
        <div className="win-body">
          {error ? <div role="alert"><p>{error}</p><button className="px-btn" onClick={retry}>Thử lại</button></div>
            : !ready ? <p role="status">Đang tải ảnh…</p> : <>
              {editing ? <PickupStickers photo={photo} onClose={() => setEditing(false)} /> : <>
                <div className="preview-stage"><img className="preview" src={photo} alt="Dải ảnh hoàn chỉnh của bạn" /></div>
                <button className="px-btn" onClick={() => setEditing(true)}>Thêm sticker</button>
              </>}
              <div className="result-actions">
                {Number(count) > 0 && <a className="px-btn start" href={photoPackUrl(token, 'all.zip')} download>Tải tất cả (.zip)</a>}
                <a className={Number(count) > 0 ? 'guest-file' : 'px-btn start'} href={photo} download={`photobooth-${token}`}>Tải dải ảnh</a>
                {Number(count) > 0 && <>
                  <a className="guest-file" href={photoPackUrl(token, 'story.jpg')} download="story.jpg">Tải ảnh Story <small>9:16 · JPEG</small></a>
                  <details><summary>Ảnh đã chọn ({count})</summary><ol className="guest-shots">
                    {Array.from({ length: count! }, (_, i) => <li key={i}>
                      <a href={photoPackUrl(token, `photo-${i + 1}.jpg`)} download={`photo-${i + 1}.jpg`}>
                        <img loading="lazy" src={photoPackUrl(token, `photo-${i + 1}.jpg`)} alt="" />Tải ảnh {i + 1}
                      </a>
                    </li>)}
                  </ol></details>
                </>}
                {count === -1 && <div role="alert">Chưa tải được danh sách ảnh lẻ. <button onClick={retry}>Thử lại</button></div>}
                <p className="guest-expiry">{Number.isNaN(+date) ? 'Liên kết có hiệu lực trong 48 giờ.' : <>Lưu ảnh trước <time dateTime={expires}>{date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</time>.</>}</p>
                {typeof navigator.share === 'function' && <button className="guest-share" type="button" onClick={async () => {
                  setShareError(false)
                  try {
                    const blob = await (await fetch(photo)).blob()
                    const file = new File([blob], `photobooth.${blob.type === 'image/png' ? 'png' : 'jpg'}`, { type: blob.type })
                    const data = { files: [file], title: 'RBS Photobooth' }
                    await navigator.share(data)
                  } catch (e) { if (!(e instanceof Error && e.name === 'AbortError')) setShareError(true) }
                }}>Chia sẻ</button>}
                {shareError && <p role="alert">Không chia sẻ được. Bạn vẫn có thể tải ảnh.</p>}
              </div>
            </>}
          <Link className="guest-home" to="/">Trang chủ</Link>
        </div>
      </section></div>
      <div className="cloud-band" aria-hidden="true" />
    </main>
  )
}
