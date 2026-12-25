import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const secret = () => randomBytes(32).toString('base64url')
const digest = value => createHash('sha256').update(value).digest('hex')
const DAY = 24 * 60 * 60_000
const LEASE = 4_000
const TOMBSTONE = { error: 'Invalid or expired credential' }

// One hosted API process. Persist pairing only; never restore a shutter command.
export default async function remoteRouter(app, options) {
  const file = options.remoteFile ?? fileURLToPath(new URL('./data/remote-pairs.json', import.meta.url))
  const pairs = new Map()
  try {
    for (const [key, pair] of JSON.parse(readFileSync(file, 'utf8'))) {
      if (pair.expires > Date.now()) pairs.set(key, pair)
    }
  } catch (error) { if (error.code !== 'ENOENT') throw error }
  function save() {
    const rows = [...pairs].filter(([, p]) => p.phone && p.expires > Date.now())
      .map(([key, { phone, expires }]) => [key, { phone, expires }])
    writeFileSync(file + '.tmp', JSON.stringify(rows), { mode: 0o600 })
    renameSync(file + '.tmp', file)
  }
  function route(path, role, fn) {
    app.post('/' + path, { bodyLimit: 1024 }, async (req, reply) => {
      reply.header('Cache-Control', 'no-store')
      const now = Date.now()
      let pair
      if (role) {
        const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? '')?.[1]
        const key = token && digest(token)
        pair = key && (role === 'booth' ? pairs.get(key) : [...pairs.values()].find(p => p[role] === key))
        if (!pair || pair.expires <= now || (role === 'invite' && pair.inviteUntil <= now)) {
          return reply.code(403).send(TOMBSTONE)
        }
      }
      return fn(pair, req.body ?? {}, now, reply)
    })
  }
  route('create', null, (_pair, _body, now, reply) => {
    for (const [key, p] of pairs) if (p.expires <= now) pairs.delete(key)
    if (pairs.size >= 1024) return reply.code(429).send({ error: 'Too many booths' })
    const booth = secret()
    pairs.set(digest(booth), { expires: now + 5 * 60_000 })
    return { booth }
  })
  route('invite', 'booth', (p, _body, now) => {
    const invite = secret()
    p.invite = digest(invite)
    p.inviteUntil = now + 120_000
    return { invite, expiresIn: 120 }
  })
  route('claim', 'invite', (p, _body, now) => {
    const phone = secret()
    Object.assign(p, { invite: null, phone: digest(phone), expires: now + DAY, live: null })
    save()
    return { phone }
  })
  route('info', 'booth', p => ({ paired: Boolean(p.phone), inviting: Boolean(p.invite && p.inviteUntil > Date.now()) }))
  route('sync', 'booth', (p, { phase, ready }, now, reply) => {
    if (typeof ready !== 'boolean' || typeof phase !== 'string' || !/^[\w-]{1,64}$/.test(phase)) {
      return reply.code(400).send({ error: 'Invalid camera state' })
    }
    if (!p.live || p.live.phase !== phase || p.live.ready !== ready || p.live.until <= now) {
      p.live = { phase, ready }
    }
    const live = p.live
    const start = Boolean(ready && live.pendingUntil > now)
    live.until = now + LEASE
    live.pendingUntil = 0
    if (start) live.delivered = true
    return { start }
  })
  route('status', 'phone', (p, _body, now) => {
    const live = p.live
    if (!live || live.until <= now) return { state: 'offline' }
    if (!live.ready || live.delivered || live.pendingUntil > now) return { state: 'busy' }
    if (!live.ticket || live.ticketUntil <= now) {
      live.ticket = secret()
      live.ticketUntil = now + LEASE
    }
    return { state: 'ready', ticket: live.ticket }
  })
  route('start', 'phone', (p, { ticket }, now, reply) => {
    const live = p.live
    if (!live?.ready || live.until <= now || live.delivered || !ticket || ticket !== live.ticket || live.ticketUntil <= now) {
      return reply.code(409).send({ error: 'Camera no longer ready' })
    }
    live.ticket = null
    live.pendingUntil = now + 2_000
    return { accepted: true }
  })
}
