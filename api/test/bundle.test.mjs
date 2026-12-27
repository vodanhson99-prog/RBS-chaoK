import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test, after } from 'node:test'
import { uploadPhotoPack } from '../../web/src/lib/photoPack.ts'

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'photo-pack-'))
process.env.PHOTOBOOTH_DATA_DIR = root
const { app } = await import('../server.mjs')
after(async () => { await app.close(); await fs.rm(root, { recursive: true, force: true }) })
// Generated solid black 9x16 JPEG; no guest images in fixtures.
const image = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAQAAkDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q==', 'base64')
const tagged = n => Buffer.concat([image.subarray(0, 2), Buffer.from([255,254,0,3,n]), image.subarray(2)])
const create = async () => (await app.inject({ method: 'POST', url: '/api/sessions', headers: { 'content-type': 'image/jpeg' }, payload: tagged(0) })).json()
const route = ({ token }) => `/api/sessions/${token}/bundle`
function pack(...files) {
  const lengths = Buffer.alloc(28)
  files.forEach((b,i) => lengths.writeUInt32BE(b.length, i*4))
  return Buffer.concat([lengths, ...files])
}
const put = (session, payload, key = session.editKey) => app.inject({ method: 'PUT', url: route(session), headers: { 'content-type': 'application/octet-stream', authorization: `Bearer ${key}` }, payload })

function unzipStored(zip) {
  const contents = {}
  let p = 0
  while (zip.readUInt32LE(p) === 0x04034b50) {
    assert.equal(zip.readUInt16LE(p+8), 0)
    const size = zip.readUInt32LE(p+18), nameLength = zip.readUInt16LE(p+26)
    const start = p+30+nameLength+zip.readUInt16LE(p+28)
    contents[zip.toString('utf8',p+30,p+30+nameLength)] = zip.subarray(start,start+size)
    p = start+size
  }
  assert.equal(zip.readUInt32LE(p), 0x02014b50)
  assert.equal(zip.readUInt32LE(zip.length-22), 0x06054b50)
  return contents
}

test('client publishes selected canvases only, preserves order, and exports story, strip and same JPEGs in ZIP', async t => {
  const session = await create()
  const ctx = { fillRect() {}, drawImage(...args) { assert.deepEqual(args, [frame, 220, 0, 640, 1920]) } }
  const canvas = id => ({ width: 100, height: 300, getContext: () => ctx, toBlob: cb => cb(new Blob([tagged(id)], { type: 'image/jpeg' })) })
  const frame = canvas(0), captures = [1,2,3].map(canvas), story = canvas(4)
  const before = globalThis.document
  globalThis.document = { createElement: () => story }
  t.after(() => { if (before) globalThis.document = before; else delete globalThis.document })
  t.mock.method(globalThis, 'fetch', async (url, { method, headers, body }) => {
    const res = await app.inject({ method, url, headers: { ...headers, 'content-type': body.type }, payload: Buffer.from(await body.arrayBuffer()) })
    return new Response(res.body, { status: res.statusCode })
  })
  await uploadPhotoPack(session, [captures[2], captures[0]], frame)
  assert.deepEqual([story.width,story.height], [1080,1920])
  assert.deepEqual((await app.inject(route(session))).json(), { photoCount: 2 })
  const expected = { 'story.jpg': tagged(4), 'photo-1.jpg': tagged(3), 'photo-2.jpg': tagged(1) }
  for (const [name, data] of Object.entries(expected)) {
    const res = await app.inject(`${route(session)}/${name}`)
    assert.equal(res.headers['cache-control'], 'no-store'); assert.deepEqual(res.rawPayload, data)
  }
  const zip = await app.inject(`${route(session)}/all.zip`)
  assert.equal(zip.headers['content-type'], 'application/zip')
  assert.deepEqual(unzipStored(zip.rawPayload), { 'strip.jpg': tagged(0), ...expected })
})

test('invalid uploads, foreign keys and storage errors leave prior pack intact; retry replaces it', async t => {
  const session = await create(), other = await create()
  const data = pack(image, tagged(1), tagged(2))
  assert.equal((await put(session, data)).statusCode, 200)
  for (const key of ['', other.editKey, session.token]) assert.equal((await put(session, data, key)).statusCode, 403)
  assert.deepEqual((await app.inject(route(other))).json(), { photoCount: 0 })
  assert.equal((await app.inject(`${route(other)}/photo-1.jpg`)).statusCode, 404)
  const wrongAspect = Buffer.from(image); wrongAspect.writeUInt16BE(8, wrongAspect.indexOf(Buffer.from([255,192]))+7)
  const gap = Buffer.from(data); gap.writeUInt32BE(0,4)
  for (const bad of [gap, pack(image), pack(wrongAspect, image), pack(image, Buffer.alloc(64)), pack(image, image.subarray(0,100)), pack(image, Buffer.alloc(3*1024**2+1)), Buffer.concat([data, image])]) {
    assert.equal((await put(session, bad)).statusCode, 400)
  }
  assert.equal((await put(session, Buffer.alloc(12*1024**2+1))).statusCode,413)
  const fault = t.mock.method(fs,'rename',async () => { throw new Error('disk unavailable') })
  assert.equal((await put(session, pack(image,image))).statusCode, 500); fault.mock.restore()
  assert.deepEqual((await app.inject(`${route(session)}/photo-2.jpg`)).rawPayload, tagged(2))
  assert.equal((await put(session, pack(image,image))).statusCode,200)
  assert.equal((await app.inject(`${route(session)}/photo-2.jpg`)).statusCode,404)
})

test('legacy sessions are strip-only; expiring session removes pack bytes and all asset access', async () => {
  const session = await create(), metaFile = path.join(root,'sessions',session.token+'.json')
  assert.deepEqual((await app.inject(route(session))).json(), { photoCount: 0 })
  assert.equal((await put(session,pack(image,image))).statusCode,200)
  const meta = JSON.parse(await fs.readFile(metaFile,'utf8')); meta.expiresAt = '2001-01-01'
  await fs.writeFile(metaFile,JSON.stringify(meta))
  for (const suffix of ['', '/story.jpg', '/photo-1.jpg', '/all.zip']) assert.equal((await app.inject(route(session)+suffix)).statusCode,404)
  assert.equal((await put(session,pack(image,image))).statusCode,404)
  await assert.rejects(fs.stat(path.join(root,'sessions',session.token+'.bundle')), { code: 'ENOENT' })
})
