// Keep eligible JPEGs byte-for-byte, including the editor's downloadable render.
export async function printJpeg(src: string, signal: AbortSignal): Promise<Blob> {
  const image = new Image()
  image.src = src
  await image.decode()
  const blob = await (await fetch(src, { signal })).blob()
  const limit = 8 * 1024 * 1024
  const scale = Math.min(1, 4096 / Math.max(image.naturalWidth, image.naturalHeight))
  if (scale === 1 && blob.type === 'image/jpeg' && blob.size <= limit) return blob
  const canvas = document.createElement('canvas')
  try {
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [.95, .8, .6]) {
      signal.throwIfAborted()
      const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (jpeg?.type === 'image/jpeg' && jpeg.size <= limit) return jpeg
    }
    throw new Error('Ảnh vượt quá giới hạn 8 MiB. Hãy chọn ảnh khác.')
  } finally { canvas.width = canvas.height = 0 }
}
