import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const publicBase = 'https://booth.example.test'

test('two-shot booth shows the share link and a guest downloads its JPEG', async ({ page, browser }) => {
  const data = await mkdtemp(join(tmpdir(), 'rbs-playwright-'))
  Object.assign(process.env, {
    PHOTOBOOTH_DATA_DIR: data,
    PUBLIC_BASE_URL: publicBase,
    CANON_PRINTER_NAME: '',
    PRINT_STAFF_PIN: '',
  })
  try {
    const { app } = await import('../../api/server.mjs')
    try {
      const base = await app.listen({ port: 0, host: '127.0.0.1' })
      const external = []
      const localOnly = context => context.route('**/*', route => {
        if (new URL(route.request().url()).origin === base) return route.continue()
        external.push(route.request().url())
        return route.abort()
      })
      await localOnly(page.context())
      await page.addInitScript(() => {
        const devices = navigator.mediaDevices
        const acquire = devices.getUserMedia.bind(devices)
        let missing = true
        devices.addEventListener('devicechange', () => { missing = false }, { once: true })
        devices.getUserMedia = options => missing
          ? Promise.reject(new DOMException('Test camera unplugged', 'NotFoundError'))
          : acquire(options)
        const enumerate = devices.enumerateDevices.bind(devices)
        devices.enumerateDevices = () => missing ? Promise.resolve([]) : enumerate()
      })
      await page.goto(`${base}/booth/robotics-two-gray`)
      await expect(page.getByText('Test camera unplugged')).toBeVisible()
      await page.evaluate(() => navigator.mediaDevices.dispatchEvent(new Event('devicechange')))
      await page.getByRole('combobox', { name: 'TIME BETWEEN SHOTS' }).selectOption('5')
      const start = page.getByRole('button', { name: 'START', exact: true })
      await expect(start).toBeEnabled({ timeout: 25_000 })
      await start.click()
      await expect(page.getByText('2 / 2', { exact: true })).toBeVisible({ timeout: 20_000 })
      await page.getByRole('button', { name: 'DONE — COMPOSE' }).click()
      await expect(page).toHaveURL(/\/result\/[A-Za-z0-9_-]{12}$/, { timeout: 30_000 })
      await expect(page.getByAltText('QR code for downloading your photo')).toBeVisible()
      const token = new URL(page.url()).pathname.split('/').at(-1)
      const shareUrl = `${publicBase}/p/${token}`
      const link = page.getByText(shareUrl, { exact: true })
      await expect(link).toBeVisible()

      const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
      try {
        await localOnly(guest.context())
        await guest.goto(`${base}${new URL(await link.innerText()).pathname}`)
        const downloadEvent = guest.waitForEvent('download')
        await guest.getByRole('link', { name: 'Tải dải ảnh' }).click()
        const download = await downloadEvent
        expect(await download.failure()).toBeNull()
        const bytes = await readFile(await download.path())
        expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]))
        expect(external).toEqual([])
      } finally {
        await guest.close()
      }
    } finally {
      await app.close()
    }
  } finally {
    await rm(data, { recursive: true, force: true })
  }
})
