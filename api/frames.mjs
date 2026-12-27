import fs from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { PNG } from 'pngjs'

const maxBytes = 8 * 1024 * 1024
const maxEncoded = Math.ceil(maxBytes / 3) * 4
const idPattern = /^custom-[\w-]{12}$/
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const token = () => randomBytes(9).toString('base64url')
const fail = (reply, code, error) => reply.code(code).send({ error })

function draftFields(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const slots = body?.slots
  if (!name || name.length > 80 || !Array.isArray(slots) || ![2, 4, 6].includes(slots.length)) return null
  if (!slots.every(s => s && [s.x, s.y, s.w, s.h].every(Number.isFinite) && s.x >= 0 && s.y >= 0 && s.w > 0 && s.h > 0 && s.x + s.w <= 1 && s.y + s.h <= 1)) return null
  return { name, slots: slots.map(({ x, y, w, h }) => ({ x, y, w, h })) }
}

function pngBytes(input, reply) {
  if (typeof input !== 'string' || !input || input.length % 4 !== 0) { fail(reply, 400, 'Chọn file PNG hợp lệ.'); return }
  if (input.length > maxEncoded) { fail(reply, 413, 'PNG vượt quá 8 MiB.'); return }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(input)) { fail(reply, 400, 'Chọn file PNG hợp lệ.'); return }
  const body = Buffer.from(input, 'base64')
  if (body.length > maxBytes) { fail(reply, 413, 'PNG vượt quá 8 MiB.'); return }
  try {
    if (body.length < 33 || !body.subarray(0, 8).equals(pngSignature) || body.readUInt32BE(8) !== 13 || body.toString('ascii', 12, 16) !== 'IHDR') throw new Error()
    const width = body.readUInt32BE(16), height = body.readUInt32BE(20)
    // pngjs bounds output only on its non-interlaced sync path.
    if (body[28] !== 0 || !width || !height || width > 4096 || height > 4096 || width * height > 8_000_000) throw new Error()
    const png = PNG.sync.read(body, { checkCRC: true })
    if (!png.data.some((value, i) => i % 4 === 3 && value < 255)) throw new Error()
    return body
  } catch { fail(reply, 400, 'Dùng PNG không xen kẽ, có vùng trong suốt và đúng giới hạn kích thước.') }
}

export async function registerFrames(app, { root, atomicWrite, sessionExpiry }) {
  const directory = path.join(root, 'frames')
  await fs.mkdir(directory, { recursive: true })
  const locks = new Map()
  const metadata = id => path.join(directory, `${id}.json`)
  const image = (id, ref) => path.join(directory, `${id}-${ref}.png`)
  const load = async id => {
    if (!idPattern.test(id)) return null
    try { return JSON.parse(await fs.readFile(metadata(id), 'utf8')) }
    catch (e) { if (e.code !== 'ENOENT') throw e; return null }
  }
  const list = async () => (await Promise.all((await fs.readdir(directory)).filter(file => file.endsWith('.json')).map(file => load(file.slice(0, -5))))).filter(Boolean)
  const admin = f => ({ id: f.id, revision: f.revision, name: f.name, slots: f.slots, hasPng: Boolean(f.art), publishedVersion: f.versions.at(-1)?.version ?? null, visible: f.visible })
  const published = f => {
    const v = f.visible && f.versions.at(-1)
    return v ? { id: f.id, version: v.version, name: v.name, src: `/api/frames/${f.id}/art/${v.version}.png`, kind: 'strip', photoSlots: v.slots, photoSlotMode: 'alpha' } : null
  }
  const staff = async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization || '')?.[1]
    if (!sessionExpiry(token)) return fail(reply, 401, 'Phiên đã hết hạn.')
  }
  const guard = { onRequest: staff, bodyLimit: 12 * 1024 * 1024 }
  async function serial(id, work) {
    const next = (locks.get(id) ?? Promise.resolve()).then(work)
    const tail = next.catch(() => {})
    locks.set(id, tail)
    try { return await next }
    finally { if (locks.get(id) === tail) locks.delete(id) }
  }
  async function commit(f, bytes) {
    const ref = bytes ? token() : null
    if (ref) f.art = ref
    try {
      if (ref) await atomicWrite(image(f.id, ref), bytes)
      await atomicWrite(metadata(f.id), JSON.stringify(f))
      return admin(f)
    } catch (e) {
      if (ref) await fs.rm(image(f.id, ref), { force: true }).catch(() => {})
      throw e
    }
  }
  async function sendArt(reply, id, ref, cache) {
    try {
      const bytes = await fs.readFile(image(id, ref))
      return reply.header('Cache-Control', cache).type('image/png').send(bytes)
    } catch (e) { if (e.code !== 'ENOENT') throw e; return fail(reply, 404, 'Không tìm thấy ảnh khung.') }
  }
  app.get('/api/frames', async (_req, reply) => {
    reply.header('Cache-Control', 'no-store')
    return (await list()).map(published).filter(Boolean)
  })
  app.get('/api/frames/:id', async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const f = await load(req.params.id)
    return (f && published(f)) || fail(reply, 404, 'Khung không còn dùng được.')
  })
  app.get('/api/frames/:id/art/:version.png', async (req, reply) => {
    const f = await load(req.params.id)
    const v = f?.versions.find(x => String(x.version) === req.params.version)
    return v ? sendArt(reply, f.id, v.art, 'public, max-age=31536000, immutable') : fail(reply, 404, 'Không tìm thấy ảnh khung.')
  })
  app.get('/api/staff/frames', guard, async () => (await list()).map(admin))
  app.get('/api/staff/frames/:id/art', guard, async (req, reply) => {
    const f = await load(req.params.id)
    if (f && String(f.revision) !== req.query.revision) return fail(reply, 409, 'Bản nháp đã thay đổi. Tải lại trước khi lưu.')
    return f?.art ? sendArt(reply, f.id, f.art, 'no-store') : fail(reply, 404, 'Không tìm thấy ảnh khung.')
  })
  app.post('/api/staff/frames', guard, async (req, reply) => {
    const fields = draftFields(req.body)
    if (!fields) return fail(reply, 400, 'Tên hoặc ô ảnh không hợp lệ.')
    const png = pngBytes(req.body.pngBase64, reply)
    if (!png) return
    const f = await commit({ ...fields, id: `custom-${token()}`, revision: 1, visible: false, versions: [] }, png)
    return reply.code(201).send(f)
  })
  const update = (action) => async (req, reply) => {
    const id = req.params.id
    if (!idPattern.test(id)) return fail(reply, 404, 'Không tìm thấy khung.')
    return serial(id, async () => {
      const f = await load(id)
      if (!f) return fail(reply, 404, 'Không tìm thấy khung.')
      if (f.revision !== req.body?.revision) return fail(reply, 409, 'Bản nháp đã thay đổi. Tải lại trước khi lưu.')
      let bytes
      if (action === 'draft') {
        const fields = draftFields(req.body)
        if (!fields) return fail(reply, 400, 'Tên hoặc ô ảnh không hợp lệ.')
        if (req.body.pngBase64 !== undefined) {
          bytes = pngBytes(req.body.pngBase64, reply)
          if (!bytes) return
        }
        Object.assign(f, fields)
      } else if (action === 'publish') {
        try { await fs.access(image(f.id, f.art)) }
        catch { return fail(reply, 400, 'Bản nháp chưa có PNG hợp lệ.') }
        f.versions.push({ version: (f.versions.at(-1)?.version ?? 0) + 1, name: f.name, slots: f.slots, art: f.art })
        f.visible = true
      } else f.visible = false
      f.revision++
      return commit(f, bytes)
    })
  }
  app.put('/api/staff/frames/:id', guard, update('draft'))
  app.post('/api/staff/frames/:id/publish', guard, update('publish'))
  app.post('/api/staff/frames/:id/hide', guard, update('hide'))
}
