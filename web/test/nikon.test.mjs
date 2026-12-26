import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fileURLToPath } from 'node:url'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
const { default: NikonHelp } = await vite.ssrLoadModule('/src/components/NikonHelp.tsx')
await vite.close()

test('Windows visitors get Nikon official download and manual installation instructions', () => {
  const html = renderToStaticMarkup(createElement(NikonHelp, { platform: 'Windows NT 10.0' }))
  assert.match(html, /https:\/\/downloadcenter\.nikonimglib\.com\/en\/download\/sw\/220\.html/)
  assert.match(html, /cài đặt/i)
  assert.match(html, /quyền camera/i)
})

test('other platforms do not get Windows-only instructions', () => {
  assert.equal(renderToStaticMarkup(createElement(NikonHelp, { platform: 'Macintosh' })), '')
})
