import type { PhotoFrame } from './frames'

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Canvas unavailable')
  return { canvas, context }
}
export function encode(canvas: HTMLCanvasElement) {
  const { promise, resolve, reject } = Promise.withResolvers<Blob>()
  canvas.toBlob(blob => {
    if (blob?.type === 'image/jpeg') resolve(blob)
    else reject(new Error('JPEG unavailable'))
  }, 'image/jpeg', .92)
  return promise
}
export function captureShot(video: HTMLVideoElement) {
  const { canvas, context } = surface(video.videoWidth, video.videoHeight)
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas
}
export function composeStrip(order: readonly number[], first: HTMLCanvasElement, render: (index: number, width: number, height: number) => HTMLCanvasElement) {
  const width = 1000, gutter = 26, slotWidth = width - 2 * gutter
  const slotHeight = Math.min(Math.round(slotWidth * first.height / first.width), Math.floor((12000 - gutter) / order.length) - gutter)
  const { canvas, context } = surface(width, (slotHeight + gutter) * order.length + gutter)
  context.fillStyle = '#f9f2e5'; context.fillRect(0, 0, canvas.width, canvas.height)
  for (const [i, index] of order.entries()) {
    const frame = render(index, slotWidth, slotHeight)
    context.drawImage(frame, gutter, gutter + i * (slotHeight + gutter))
    frame.width = frame.height = 0
  }
  return encode(canvas)
}
export async function renderFrame(frame: PhotoFrame, drawPhoto: (context: CanvasRenderingContext2D, index: number, x: number, y: number, w: number, h: number) => void, longEdge = 2048) {
  const image = new Image()
  image.src = frame.src
  await image.decode()
  const scale = longEdge / Math.max(image.naturalWidth, image.naturalHeight)
  const width = Math.round(image.naturalWidth * scale), height = Math.round(image.naturalHeight * scale)
  const overlay = document.createElement('canvas')
  overlay.width = width; overlay.height = height
  const art = overlay.getContext('2d', { willReadFrequently: true })!
  art.drawImage(image, 0, 0, width, height)
  const pixels = art.getImageData(0, 0, width, height)
  const data = pixels.data
  for (const slot of frame.slots) {
    const left = Math.max(0, Math.floor(slot.x * width)), top = Math.max(0, Math.floor(slot.y * height))
    const right = Math.min(width, Math.ceil((slot.x + slot.w) * width)), bottom = Math.min(height, Math.ceil((slot.y + slot.h) * height))
    const w = right - left, h = bottom - top
    if (w <= 0 || h <= 0) continue
    const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
    let count = 0
    for (let y = top + Math.floor(h * .2); y < bottom - Math.floor(h * .2); y += 2) {
      for (let x = left + Math.floor(w * .2); x < right - Math.floor(w * .2); x += 2) {
        const p = (y * width + x) * 4
        for (let c = 0; c < 3; c++) hist[c][data[p + c]]++
        count++
      }
    }
    const key = hist.map(channel => {
      let total = 0
      for (let i = 0; i < 256; i++) { total += channel[i]; if (total >= Math.ceil(count / 2)) return i }
      return 0
    })
    const candidates = new Uint8Array(w * h), visited = new Uint8Array(w * h)
    const radius = Math.min((slot.radius ?? 0) * width, w / 2, h / 2)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y)
      if (radius && dx < radius && dy < radius && (radius - dx) ** 2 + (radius - dy) ** 2 > radius ** 2) continue
      const p = ((top + y) * width + left + x) * 4
      if ((data[p] - key[0]) ** 2 + (data[p + 1] - key[1]) ** 2 + (data[p + 2] - key[2]) ** 2 <= 900) candidates[y * w + x] = 1
    }
    // Remove the largest matching region; ornaments crossing a window stay opaque.
    let largest: number[] = []
    for (let start = 0; start < candidates.length; start++) {
      if (!candidates[start] || visited[start]) continue
      const component = [start]
      visited[start] = 1
      for (let i = 0; i < component.length; i++) {
        const p = component[i], x = p % w, y = Math.floor(p / w)
        for (const next of [x > 0 ? p - 1 : -1, x + 1 < w ? p + 1 : -1, y > 0 ? p - w : -1, y + 1 < h ? p + w : -1]) {
          if (next >= 0 && candidates[next] && !visited[next]) { visited[next] = 1; component.push(next) }
        }
      }
      if (component.length > largest.length) largest = component
    }
    for (const p of largest) data[((top + Math.floor(p / w)) * width + left + p % w) * 4 + 3] = 0
  }
  art.putImageData(pixels, 0, 0)
  const { canvas, context } = surface(width, height)
  context.fillStyle = '#111'; context.fillRect(0, 0, width, height)
  for (const [i, slot] of frame.slots.entries()) {
    const x = Math.round(slot.x * width), y = Math.round(slot.y * height)
    const w = Math.round(slot.w * width), h = Math.round(slot.h * height)
    context.save()
    if (slot.radius) {
      const r = Math.min(slot.radius * width, w / 2, h / 2)
      context.beginPath(); context.roundRect(x, y, w, h, r); context.clip()
    }
    drawPhoto(context, i, x, y, w, h)
    context.restore()
  }
  context.drawImage(overlay, 0, 0)
  overlay.width = overlay.height = 0
  return canvas
}

export async function composeFrame(order: readonly number[], frame: PhotoFrame, render: (index: number, width: number, height: number) => HTMLCanvasElement) {
  const canvas = await renderFrame(frame, (context, index, x, y, w, h) => {
    const photo = render(order[index], w, h)
    context.drawImage(photo, x, y)
    photo.width = photo.height = 0
  })
  try { return await encode(canvas) } finally { canvas.width = canvas.height = 0 }
}
export type Sticker = 'star' | 'heart'
export function drawSticker(g: CanvasRenderingContext2D, shape: Sticker, x: number, y: number, unit: number) {
  g.save()
  g.translate(x, y)
  g.scale(unit, unit)
  g.lineWidth = .10; g.strokeStyle = '#201b25'; g.lineJoin = 'round'; g.beginPath()
  if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .46 : 1
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    g.fillStyle = '#ffd457'
  } else {
    g.moveTo(0, .85); g.bezierCurveTo(-2, -.48, -.5, -1.55, 0, -.48); g.bezierCurveTo(.5, -1.55, 2, -.48, 0, .85)
    g.fillStyle = '#ff91ac'
  }
  g.closePath(); g.fill(); g.stroke()
  g.restore()
}
export function stickerPhoto(image: HTMLImageElement, shape: Sticker, x: number, y: number) {
  const { canvas, context: g } = surface(image.naturalWidth, image.naturalHeight)
  g.drawImage(image, 0, 0)
  const unit = Math.min(canvas.width, canvas.height) * .13
  const inset = unit * 1.55
  drawSticker(g, shape, inset + (canvas.width - 2 * inset) * x / 100, inset + (canvas.height - 2 * inset) * y / 100, unit)
  return encode(canvas)
}
