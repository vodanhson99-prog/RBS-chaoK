import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { usePickupPhoto } from '../lib/usePickupPhoto'
import TetBackdrop from '../components/TetBackdrop'
import './result-redesign.css'

export default function Download() {
  const { token = '' } = useParams()
  return <GuestPhoto key={token} token={token} />
}

function GuestPhoto({ token }: { token: string }) {
  const [attempt, retry] = useState(0)
  const src = usePickupPhoto(token, attempt)
  return <main className="pickup guest-pickup"><TetBackdrop /><header><strong>RBS Photobooth</strong></header>
    <section><h1>Ảnh của bạn</h1>
      {src === undefined && <p role="status">Đang tải ảnh…</p>}
      {src === null && <p role="alert">Không tải được ảnh. Kiểm tra kết nối; liên kết hết hạn sau 48 giờ. <button onClick={() => retry(n=>n+1)}>Thử lại</button></p>}
      {src && <><a className="save-photo" href={src} download={`RBS-${token}.jpg`}>Lưu ảnh</a><img className="finished-strip" src={src} alt="Ảnh ghép RBS của bạn" /><p>Nếu ảnh mở trong tab mới, nhấn giữ ảnh để lưu.</p></>}
    </section></main>
}
