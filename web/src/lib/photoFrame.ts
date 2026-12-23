import { canvasToJpegBlob, composeStrip, type loadTemplateAssets } from './compose'
import { renderCrop, type CapturedShot } from './crop'
import { applyOverlay, type Rect } from './overlay'

export type FrameAssets = Awaited<ReturnType<typeof loadTemplateAssets>>
export type Sticker = { image: HTMLImageElement; corner: 'tl' | 'tr' | 'bl' | 'br' }
export type EditedShot = CapturedShot & { sticker?: Sticker }

export function frameSlots({ slots, overlay }: FrameAssets): Rect[] {
  return slots.length ? slots : [{ x: 0, y: 0, w: overlay.width, h: overlay.height }]
}

function drawSticker(ctx: CanvasRenderingContext2D, sticker: Sticker, { x, y, w, h }: Rect) {
  const { image, corner } = sticker
  const scale = Math.min(w * 0.3 / image.naturalWidth, h * 0.35 / image.naturalHeight)
  const sw = image.naturalWidth * scale, sh = image.naturalHeight * scale
  ctx.drawImage(image, x + (corner.endsWith('l') ? w * .04 : w * .96 - sw), y + (corner.startsWith('t') ? h * .04 : h * .96 - sh), sw, sh)
}

export function drawShot(ctx: CanvasRenderingContext2D, { source, crop, sticker }: EditedShot, rect: Rect) {
  const { x, y, w, h } = rect
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, rect.radius ?? 0)
  ctx.clip()
  ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, x, y, w, h)
  if (sticker) drawSticker(ctx, sticker, rect)
  ctx.restore()
}

export function encodeFrame(shots: EditedShot[], assets: FrameAssets) {
  if (shots.length !== frameSlots(assets).length) throw new Error('Số ảnh không khớp với khung.')
  const photos = shots.map(({source, crop, sticker}) => {
    const photo = renderCrop(source, crop)
    if (sticker) drawSticker(photo.getContext('2d')!, sticker, {x: 0, y: 0, w: photo.width, h: photo.height})
    return photo
  })
  const frame = assets.slots.length ? composeStrip(photos, assets.overlay, assets.slots) : applyOverlay(photos[0], assets.overlay)
  return canvasToJpegBlob(frame)
}
