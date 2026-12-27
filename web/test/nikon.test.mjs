import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { fileURLToPath } from 'node:url'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
const { default: NikonHelp } = await vite.ssrLoadModule('/src/components/NikonHelp.tsx')
const { default: Booth } = await vite.ssrLoadModule('/src/pages/Booth.tsx')
await vite.close()

test('Windows visitors get Nikon official download and manual installation instructions', () => {
  const html = renderToStaticMarkup(createElement(NikonHelp, { platform: 'Windows NT 10.0' }))
  assert.match(html, /https:\/\/downloadcenter\.nikonimglib\.com\/en\/download\/sw\/220\.html/)
  assert.match(html, /cài đặt/i)
  assert.match(html, /quyền camera/i)
})

test('Windows booth shows only a named camera dropdown at the camera picker', ({ mock }) => {
  mock.getter(navigator, 'userAgent', () => 'Windows NT 10.0')
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/booth/robotics-two-gray'] },
    createElement(Routes, null, createElement(Route, { path: '/booth/:templateId', element: createElement(Booth) }))))
  assert.doesNotMatch(html, /CHOOSE CAMERA|Use a webcam|Nikon setup/)
  assert.match(html, /<select[^>]*aria-label="Choose camera"[^>]*><option[^>]*>No cameras listed<\/option><\/select>/)
})

test('other platforms do not get Windows-only instructions', () => {
  assert.equal(renderToStaticMarkup(createElement(NikonHelp, { platform: 'Macintosh' })), '')
})
