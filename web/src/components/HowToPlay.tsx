import NikonHelp from './NikonHelp'
import TypeLines from './TypeLines'
import { COUNTDOWN_SECONDS } from '../lib/sPose'

const HOWTO = [
  'Đứng trước camera, giơ hai bàn tay.',
  'Tay trên cong sang trái, tay dưới cong sang phải — tạo chữ S lật ngược.',
  `Giữ pose khoảng nửa giây để khóa, đếm ${COUNTDOWN_SECONDS} giây rồi máy tự chụp. Có thể hạ tay để tạo dáng.`,
  'Trước khi chụp, chọn nhịp nhanh (5 giây) hoặc thong thả (15 giây). Giơ chữ S một lần để bắt đầu cả loạt.',
]

// Kept for event setups that need instructions; not mounted on Home.
export default function HowToPlay() {
  return (
    <section className="win arcade-panel">
      <header className="win-bar">HOW TO PLAY</header>
      <div className="win-body">
        <TypeLines lines={HOWTO} />
        <NikonHelp platform={navigator.userAgent} />
      </div>
    </section>
  )
}
