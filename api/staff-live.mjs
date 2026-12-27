import { createHmac, randomBytes } from 'node:crypto'

const key = () => randomBytes(32).toString('base64url')
const LEASE = 3000
const PAIR = 8 * 60 * 60_000
const INVITE = 120_000
const TTL = 2000
const phases = ['idle', 'starting', 'ready', 'countdown', 'review', 'switching', 'uploading', 'error']
const validId = value => typeof value === 'string' && /^[\w-]{1,80}$/.test(value)
const device = value => typeof value === 'string' && value.length > 0 && value.length <= 256
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const snapshotOk = s => s && (s.runId === null || validId(s.runId)) && phases.includes(s.phase) &&
  [0, 1, 2, 4, 6].includes(s.slots) && integer(s.saved, 0, s.slots) &&
  (s.slot === null || integer(s.slot, 0, s.slots - 1)) && (s.countdown === null || integer(s.countdown, 0, 15)) &&
  (s.cameraId === null || device(s.cameraId)) && typeof s.gestureEnabled === 'boolean' && Array.isArray(s.cameras) &&
  s.cameras.length <= 32 && s.cameras.every(c => c && device(c.deviceId) && typeof c.label === 'string' && c.label.length <= 256)

function fits(c, s) {
  if (!s?.runId || c.runId !== s.runId) return false
  switch (c.action) {
    case 'start': return s.phase === 'ready' && s.saved < s.slots
    case 'cancel': return s.phase === 'countdown'
    case 'retake': return ['ready', 'review'].includes(s.phase) && integer(c.slot, 0, s.saved - 1)
    case 'camera': return !['idle', 'uploading', 'switching'].includes(s.phase) && s.cameras.some(d => d.deviceId === c.deviceId)
    case 'gesture': return !['idle', 'uploading'].includes(s.phase) && typeof c.enabled === 'boolean'
    default: return false
  }
}

function queueSignals(from, target, peerId, role) {
  for (const signal of Array.isArray(from) ? from.slice(0, 32) : []) {
    const { type, value } = signal ?? {}
    if (signal?.peerId !== peerId || !value || target.length >= 32) continue
    const candidate = type === 'candidate' && typeof value.candidate === 'string' && value.candidate.length <= 4096
    const description = type === (role === 'booth' ? 'offer' : 'answer') && value.type === type &&
      typeof value.sdp === 'string' && value.sdp.length <= 32_768
    if (candidate || description) target.push({ peerId, type, value })
  }
}

function rtcServers(at, expires) {
  const servers = []
  const { STAFF_STUN_URL, STAFF_TURN_URL, STAFF_TURN_SECRET } = process.env
  if (STAFF_STUN_URL) servers.push({ urls: STAFF_STUN_URL })
  if (STAFF_TURN_URL && STAFF_TURN_SECRET) {
    const username = `${Math.ceil(Math.min(expires, at + 15 * 60_000) / 1000)}:${key()}`
    // Standard TURN REST credential, kept separate from staff PIN and session credentials.
    const credential = createHmac('sha1', STAFF_TURN_SECRET).update(username).digest('base64')
    servers.push({ urls: STAFF_TURN_URL, username, credential })
  }
  return servers
}

export function registerStaffLive(app, { sessionExpiry, now = Date.now, iceServers = rtcServers }) {
  const booths = new Map()
  const error = (reply, status, message) => reply.code(status).send({ error: message })
  const clearMedia = b => { b.peerId = null; b.toBooth = []; b.toStaff = []; b.rtc = null }
  const clearControl = b => { b.pending = null; b.ack = null }
  const reset = b => { clearMedia(b); clearControl(b); b.staffUntil = 0 }
  const staffDeadline = (b, at) => Math.max(0, Math.min(b.pairedUntil || 0, sessionExpiry(b.staffToken) ?? 0) - at)
  function lease(b, at) {
    return Math.max(0, Math.min(b.boothUntil - at, b.staffUntil - at, staffDeadline(b, at)))
  }
  function refresh(b, at) {
    if (!lease(b, at)) { clearMedia(b); clearControl(b) }
    if (b.pending?.until <= at) b.pending = null
  }
  function media(b, at) {
    const leaseMs = lease(b, at)
    if (leaseMs && b.snapshot?.runId && !b.peerId) {
      b.peerId = key(); b.rtc = iceServers(at, at + staffDeadline(b, at))
    }
    return { leaseMs, peerId: leaseMs ? b.peerId : null, iceServers: leaseMs && b.peerId ? b.rtc : [] }
  }
  function newInvite(b, at) {
    reset(b); b.staffToken = null; b.resumeKey = null; b.pairedUntil = 0
    b.invite = key(); b.inviteExpiresAt = at + INVITE
    return { invite: b.invite, inviteExpiresAt: b.inviteExpiresAt }
  }
  const route = (name, role, handler) => app.post(`/api/staff/live/${name}`, { bodyLimit: 64 * 1024 }, (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization || '')?.[1]
    const at = now()
    if (!token || (role === 'staff' ? !(sessionExpiry(token) > at) : !booths.has(token))) return error(reply, 401, 'Phiên không hợp lệ.')
    const body = req.body ?? {}
    return handler(body, token, at, reply)
  })
  route('open', 'staff', (_body, _token, at, reply) => {
    for (const [id, b] of booths) if (Math.max(b.pairedUntil, b.boothUntil, b.inviteExpiresAt) <= at) booths.delete(id)
    if (booths.size >= 32) return error(reply, 429, 'Quá nhiều booth.')
    const boothKey = key()
    const booth = { boothUntil: 0, snapshot: null, seen: new Set() }
    booths.set(boothKey, booth)
    return { boothKey, ...newInvite(booth, at), staffOrigin: process.env.STAFF_ORIGIN || null }
  })
  for (const action of ['invite', 'revoke']) route(action, 'staff', ({ boothKey }, _token, at, reply) => {
    const b = booths.get(boothKey)
    if (!b) return error(reply, 404, 'Booth không còn hoạt động.')
    const invite = newInvite(b, at)
    if (action === 'invite') return { ...invite, staffOrigin: process.env.STAFF_ORIGIN || null }
    b.invite = null
    return { ok: true }
  })
  const by = (field, value) => typeof value === 'string' && [...booths.values()].find(b => b[field] === value)
  for (const action of ['claim', 'resume']) route(action, 'staff', (body, token, at, reply) => {
    const field = action === 'claim' ? 'invite' : 'resumeKey'
    const b = by(field, body[field])
    if (!b || (action === 'claim' ? b.inviteExpiresAt : b.pairedUntil) <= at) return error(reply, 404, 'Mã ghép đã hết hạn hoặc bị thu hồi.')
    if (action === 'claim') { b.invite = null; b.pairedUntil = at + PAIR; b.resumeKey = key() }
    // Keep same-tab credential stable so a lost resume response can be retried.
    if (action === 'claim' || b.staffToken !== token) reset(b)
    b.staffToken = token
    return { resumeKey: b.resumeKey, pairedUntil: b.pairedUntil }
  })
  function paired(resumeKey, token, at) {
    const b = by('resumeKey', resumeKey)
    return b?.staffToken === token && b.pairedUntil > at ? b : null
  }
  route('leave', 'staff', ({ resumeKey }, token, at, reply) => {
    const b = paired(resumeKey, token, at)
    if (!b) return error(reply, 404, 'Chưa ghép booth.')
    reset(b); b.staffToken = null; b.resumeKey = null; b.pairedUntil = 0
    return { ok: true }
  })
  route('booth-sync', 'booth', ({ snapshot, ack, signals }, token, at, reply) => {
    if (!snapshotOk(snapshot)) return error(reply, 400, 'Trạng thái booth không hợp lệ.')
    const b = booths.get(token)
    refresh(b, at)
    if (b.snapshot?.runId !== snapshot.runId) { clearMedia(b); clearControl(b); b.seen.clear() }
    b.snapshot = snapshot; b.boothUntil = at + LEASE
    const out = media(b, at)
    if (!out.leaseMs) return { ...out, signals: [] }
    if (b.peerId) queueSignals(signals, b.toStaff, b.peerId, 'booth')
    if (b.pending?.delivered && ack?.id === b.pending.command.id && ['applied', 'rejected'].includes(ack.result)) {
      b.ack = { id: ack.id, result: ack.result }; b.pending = null
    }
    let command
    if (b.pending && !b.pending.delivered) {
      b.pending.delivered = true
      command = { ...b.pending.command, ttlMs: Math.min(out.leaseMs, b.pending.until - at) }
    }
    return { ...out, command, signals: b.toBooth.splice(0) }
  })
  route('staff-sync', 'staff', ({ resumeKey, signals, restartMedia }, token, at, reply) => {
    const b = paired(resumeKey, token, at)
    if (!b) return error(reply, 404, 'Chưa ghép booth.')
    refresh(b, at)
    b.staffUntil = at + LEASE
    if (restartMedia === true) clearMedia(b)
    const out = media(b, at)
    if (out.peerId) queueSignals(signals, b.toBooth, b.peerId, 'staff')
    return { ...out, snapshot: b.snapshot, ack: b.ack, signals: out.peerId ? b.toStaff.splice(0) : [] }
  })
  route('command', 'staff', ({ resumeKey, command }, token, at, reply) => {
    const b = paired(resumeKey, token, at)
    if (!b) return error(reply, 404, 'Chưa ghép booth.')
    if (!validId(command?.id)) return error(reply, 400, 'Lệnh không hợp lệ.')
    refresh(b, at)
    if (!lease(b, at) || b.pending || b.seen.size >= 2048 || b.seen.has(command.id) || !fits(command, b.snapshot)) {
      return error(reply, 409, 'Booth không sẵn sàng cho thao tác này.')
    }
    const { id, runId, action, slot, deviceId, enabled } = command
    b.seen.add(id); b.ack = null
    b.pending = { command: { id, runId, action, slot, deviceId, enabled }, until: at + TTL }
    return reply.code(202).send({ id })
  })
}
