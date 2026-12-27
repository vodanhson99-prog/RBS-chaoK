import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, timingSafeEqual } from 'node:crypto'
import yazl from 'yazl'

// Wire and on-disk format: 7 big-endian uint32 JPEG lengths (story first,
// then 1–6 final photos, zero-padded), followed by those bytes in order.
const SLOTS = 7, HEADER = SLOTS * 4, LIMIT = 12 * 1024 ** 2, FILE_LIMIT = 3 * 1024 ** 2
const route = '/api/sessions/:token/bundle'

export function ownsSession(req, meta) {
  const key = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '')?.[1]
  return Boolean(key && /^[a-f0-9]{64}$/.test(meta.editHash) && timingSafeEqual(createHash('sha256').update(key).digest(), Buffer.from(meta.editHash, 'hex')))
}

function entries(header, size) {
  if (header.length < HEADER || size > LIMIT) return null
  let offset = HEADER
  const files = []
  for (let i = 0; i < SLOTS; i++) {
    const length = header.readUInt32BE(i * 4)
    if (!length) continue
    if (i !== files.length || length > FILE_LIMIT || offset + length > size) return null
    files.push({ name: i ? `photo-${i}.jpg` : 'story.jpg', offset, length })
    offset += length
  }
  return offset === size && files.length >= 2 ? files : null
}

// Browser canvas emits baseline or progressive JPEG. Inspect segment bounds,
// frame dimensions and start of scan without allocating decoded pixel buffers.
export function validJpeg(image, story) {
  if (image.length < 32 || image.readUInt16BE(0) !== 0xffd8 || image.readUInt16BE(image.length - 2) !== 0xffd9) return false
  let frame = false
  for (let p = 2; p + 4 < image.length - 2;) {
    if (image[p++] !== 0xff) return false
    while (image[p] === 0xff) p++
    if (p + 3 > image.length - 2) return false
    const marker = image[p++], length = image.readUInt16BE(p)
    if (length < 2 || p + length > image.length - 2) return false
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 11 || image[p + 2] !== 8) return false
      const h = image.readUInt16BE(p + 3), w = image.readUInt16BE(p + 5)
      if (!w || !h || w > 4096 || h > 4096 || (story && w * 16 !== h * 9)) return false
      frame = true
    }
    if (marker === 0xda) return frame && length >= 8 && p + length < image.length - 2
    p += length
  }
  return false
}

export default async function bundleRoutes(app, { data, readSession, atomicWrite }) {
  const file = id => path.join(data, `${id}.bundle`)
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: LIMIT }, (_req, body, done) => done(null, body))
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff')
    const session = await readSession(req.params.token)
    if (!session) return reply.code(404).send({ error: 'Session not found' })
    if (req.method === 'PUT' && !ownsSession(req, session)) return reply.code(403).send({ error: 'Owner credential required' })
  })

  app.put(route, { bodyLimit: LIMIT }, async (req, reply) => {
    const body = req.body
    const files = req.headers['content-type']?.split(';')[0].trim().toLowerCase() === 'application/octet-stream' && Buffer.isBuffer(body) && entries(body, body.length)
    if (!files || !files.every(({ offset, length }, i) => validJpeg(body.subarray(offset, offset + length), i === 0))) {
      return reply.code(400).send({ error: 'Expected 9:16 JPEG story and 1–6 final JPEG photos' })
    }
    const id = req.params.token
    await atomicWrite(file(id), body)
    // Session may have expired while its body was in flight or being written.
    if (!await readSession(id)) {
      await fs.rm(file(id), { force: true })
      return reply.code(404).send({ error: 'Session expired' })
    }
    return { photoCount: files.length - 1 }
  })

  async function open(id) {
    try { return await fs.open(file(id), 'r') }
    catch (e) { if (e.code !== 'ENOENT') throw e; return null }
  }
  async function readIndex(handle) {
    const header = Buffer.alloc(HEADER)
    const { bytesRead } = await handle.read(header, 0, HEADER, 0)
    const files = entries(header.subarray(0, bytesRead), (await handle.stat()).size)
    if (!files) throw new Error('Invalid stored bundle')
    return files
  }
  app.get(route, async req => {
    const handle = await open(req.params.token)
    if (!handle) return { photoCount: 0 }
    try { return { photoCount: (await readIndex(handle)).length - 1 } }
    finally { await handle.close() }
  })
  app.get(`${route}/:name`, async (req, reply) => {
    const { token: id, name } = req.params
    const handle = await open(id)
    if (!handle) return reply.code(404).send({ error: 'Bundle not found' })
    try {
      const files = await readIndex(handle)
      if (name === 'all.zip') {
        const archive = new yazl.ZipFile()
        const strip = await fs.readFile(path.join(data, `${id}.jpg`))
        archive.addBuffer(strip, strip[0] === 0x89 ? 'strip.png' : 'strip.jpg', { compress: false })
        // Read from same open file, even if owner publishes a replacement.
        const body = await handle.readFile()
        for (const { offset, length, name } of files) archive.addBuffer(body.subarray(offset, offset + length), name, { compress: false })
        archive.end()
        return reply.type('application/zip').header('Content-Disposition', `attachment; filename="photobooth-${id}.zip"`).send(archive.outputStream)
      }
      const entry = files.find(f => f.name === name)
      if (!entry) return reply.code(404).send({ error: 'Photo not found' })
      const image = Buffer.alloc(entry.length)
      const { bytesRead } = await handle.read(image, 0, image.length, entry.offset)
      if (bytesRead !== image.length) throw new Error('Incomplete stored image')
      return reply.type('image/jpeg').header('Content-Disposition', `inline; filename="${name}"`).send(image)
    } finally { await handle.close() }
  })
}
