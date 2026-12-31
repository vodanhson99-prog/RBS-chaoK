import { defineMiddleware } from 'astro:middleware'
import { request as httpRequest } from 'node:http'
import { Readable } from 'node:stream'
import type { IncomingHttpHeaders } from 'node:http'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'

const operator = new URL(process.env.RBS_OPERATOR_ORIGIN ?? 'http://127.0.0.1:3000')
const guest = new URL(process.env.RBS_PUBLIC_ORIGIN ?? operator.origin)
const backend = new URL(process.env.RBS_BACKEND_ORIGIN ?? 'http://127.0.0.1:8888')
const excluded = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'forwarded', 'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port', 'x-forwarded-for'])
const media = /^\/p\/[^/]+\/(?:image|download)$/
const publicReads = /^(?:\/(?:p|edit)\/[^/]+(?:\/(?:image|download))?|\/api\/(?:pickup\/[^/]+|edit\/[^/]+(?:\/sources\/[0-9]+)?|sessions\/[^/]+\/print-requests)|\/(?:_astro|hand-runtime)\/[^/].*)$/
const publicPosts = /^\/api\/(?:edit\/[^/]+\/(?:claim|resume-final)|sessions\/[^/]+\/print-requests)$/
const publicPuts = /^\/api\/edit\/[^/]+\/final$/

export function forward(req: Request, path: string, host: string): Promise<Response> {
  const { promise, resolve, reject } = Promise.withResolvers<Response>()
  const headers: IncomingHttpHeaders = Object.fromEntries([...req.headers].filter(([name]) => !excluded.has(name)))
    headers.host = host
    const upstream = httpRequest(backend, { method: req.method, path, headers, signal: req.signal }, res => {
      const reply = new Headers()
      for (let i = 0; i < res.rawHeaders.length; i += 2) {
        const name = res.rawHeaders[i]
        if (!excluded.has(name.toLowerCase())) reply.append(name, res.rawHeaders[i + 1])
      }
      const status = res.statusCode ?? 502
      const noBody = req.method === 'HEAD' || status === 204 || status === 205 || status === 304
      if (noBody) res.resume()
      resolve(new Response(noBody ? null : Readable.toWeb(res) as ReadableStream<Uint8Array>, { status, headers: reply }))
    })
    upstream.on('error', reject)
    if (req.body) Readable.fromWeb(req.body as NodeReadableStream).on('error', error => upstream.destroy(error)).pipe(upstream)
    else upstream.end()
  return promise
}

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  const host = request.headers.get('host') ?? url.host
  if (host !== operator.host && host !== guest.host) return new Response('Wrong host', { status: 421 })
  const path = url.pathname
  if (host !== operator.host || process.env.RBS_RECEIVE_ONLY === 'true') {
    const allowed = (request.method === 'GET' || request.method === 'HEAD') ? publicReads.test(path)
      : request.method === 'POST' ? publicPosts.test(path) : request.method === 'PUT' && publicPuts.test(path)
    if (!allowed) return new Response('Not found', { status: 404 })
  }
  if (path.startsWith('/api/') || media.test(path)) {
    try { return await forward(request, path + url.search, host) }
    catch { return new Response('Backend unavailable', { status: 502 }) }
  }
  return next()
})
