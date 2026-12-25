import { cropRectForAspect, type CropRect } from './geom.ts'
import type { CapturedShot } from './crop'

export function toggleShot(selected: number[], index: number, limit: number) {
  if (selected.includes(index)) return selected.filter(i => i !== index)
  return selected.length < limit ? [...selected, index].sort((a, b) => a - b) : selected
}

export function assignSlots(shots: CapturedShot[], selected: number[], slots: { w: number; h: number }[]): CapturedShot[] {
  return selected.map((index, slot) => {
    const { source } = shots[index]
    const aspect = slots[slot].w / slots[slot].h
    return { source, aspect, crop: cropRectForAspect(source.width, source.height, aspect) }
  })
}

export function zoomCrop(source: { width: number; height: number }, base: CropRect, crop: CropRect, zoom: number): CropRect {
  const w = base.w / zoom
  const h = base.h / zoom
  return {
    w, h,
    x: Math.max(0, Math.min(source.width - w, crop.x + (crop.w - w) / 2)),
    y: Math.max(0, Math.min(source.height - h, crop.y + (crop.h - h) / 2)),
  }
}
