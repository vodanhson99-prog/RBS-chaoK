import { photoPackUrl, type CreatedSession } from './api.ts'

function jpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob?.type === 'image/jpeg' ? resolve(blob) : reject(new Error('Không thể tạo ảnh JPEG.')), 'image/jpeg', 0.89))
}

/** Call only after selection/cropping is final. Never accepts a capture history. */
export async function uploadPhotoPack(session: CreatedSession, finalShots: HTMLCanvasElement[], composed: HTMLCanvasElement): Promise<void> {
  if (finalShots.length < 1 || finalShots.length > 6) throw new Error('Bộ ảnh cần từ 1 đến 6 ảnh đã chọn.')
  const story = document.createElement('canvas')
  story.width = 1080
  story.height = 1920
  const ctx = story.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, story.width, story.height)
  // Fit the entire finished frame; no clipped faces, stretched artwork, or theme chrome.
  const scale = Math.min(story.width / composed.width, story.height / composed.height)
  const w = composed.width * scale, h = composed.height * scale
  ctx.drawImage(composed, (story.width - w) / 2, (story.height - h) / 2, w, h)
  const files = [await jpeg(story)]
  for (const shot of finalShots) {
    const scale = Math.min(1, 1920 / Math.max(shot.width, shot.height))
    if (scale === 1) files.push(await jpeg(shot))
    else {
      const smaller = document.createElement('canvas')
      smaller.width = Math.max(1, Math.round(shot.width * scale))
      smaller.height = Math.max(1, Math.round(shot.height * scale))
      smaller.getContext('2d')!.drawImage(shot, 0, 0, smaller.width, smaller.height)
      files.push(await jpeg(smaller))
    }
  }
  // Matches api/bundle.mjs: story length, then six photo lengths, zero padded.
  const header = new DataView(new ArrayBuffer(7 * 4))
  files.forEach((f, i) => header.setUint32(i * 4, f.size))
  const body = new Blob([header.buffer, ...files], { type: 'application/octet-stream' })
  if (body.size > 12 * 1024 ** 2 || files.some(f => f.size > 3 * 1024 ** 2)) throw new Error('Bộ ảnh vượt quá dung lượng cho phép.')
  const res = await fetch(photoPackUrl(session.token), {
    method: 'PUT', headers: { Authorization: `Bearer ${session.editKey}` }, body, signal: AbortSignal.timeout(60_000),
  })
  if (!res.ok) throw new Error(`Không thể lưu bộ ảnh (${res.status}).`)
}
