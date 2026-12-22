import { cropRectForAspect, type CropRect } from './geom'

export type CapturedShot = {
  source: HTMLCanvasElement
  aspect: number
  crop: CropRect
}

export function defaultCropRect(srcW: number, srcH: number, aspect: number): CropRect {
  return cropRectForAspect(srcW, srcH, aspect)
}

export function clampCropRect(rect: CropRect, srcW: number, srcH: number): CropRect {
  const w = Math.min(Math.max(rect.w, 1), Math.max(1, srcW))
  const h = Math.min(Math.max(rect.h, 1), Math.max(1, srcH))
  return {
    x: Math.min(Math.max(rect.x, 0), Math.max(0, srcW - w)),
    y: Math.min(Math.max(rect.y, 0), Math.max(0, srcH - h)),
    w,
    h,
  }
}

export function panCropRect(
  crop: CropRect,
  dx: number,
  dy: number,
  srcW: number,
  srcH: number,
): CropRect {
  return clampCropRect({ ...crop, x: crop.x + dx, y: crop.y + dy }, srcW, srcH)
}

export function renderCrop(source: HTMLCanvasElement, crop: CropRect): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = Math.max(1, Math.round(crop.w))
  out.height = Math.max(1, Math.round(crop.h))
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, out.width, out.height)
  return out
}
