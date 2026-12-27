import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'

const { PNG } = createRequire(new URL('../../api/package.json', import.meta.url))('pngjs')
function png(red, blue) {
  const image = new PNG({ width: 240, height: 360 })
  for (let x = 0; x < image.width; x++) for (let y = 0; y < 24; y++) {
    const p = (y * image.width + x) * 4
    image.data.set([red, 0, blue, 255], p)
  }
  return PNG.sync.write(image)
}

test('mobile editor publishes a custom frame and an active booth keeps its original art', async ({ browser, page }) => {
  const root = await mkdtemp(join(tmpdir(), 'rbs-frame-e2e-'))
  Object.assign(process.env, { PHOTOBOOTH_DATA_DIR: root, PRINT_STAFF_PIN: 'e2e-frame-pin', CANON_PRINTER_NAME: '' })
  const { app } = await import('../../api/server.mjs?frame-editor-e2e')
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const base = await app.listen({ port: 0, host: '127.0.0.1' })
    for (const target of [page, phone]) await target.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort())
    await phone.goto(`${base}/staff`)
    await phone.getByLabel('PIN nhân viên').fill('e2e-frame-pin')
    await phone.getByRole('button', { name: 'Mở bảng nhân viên' }).click()
    await phone.getByRole('button', { name: 'Khung ảnh', exact: true }).click()
    await phone.getByLabel('Tên khung').fill('Khung sự kiện')
    const input = phone.getByLabel('PNG khung')
    await input.setInputFiles({ name: 'red.png', mimeType: 'image/png', buffer: png(255, 0) })
    await expect(phone.getByLabel('Xem thử khung')).toBeVisible()
    await phone.getByLabel('X (%)', { exact: true }).fill('15')
    await phone.getByRole('button', { name: 'Lưu nháp' }).click()
    await expect(phone.getByText('Đã lưu nháp.')).toBeVisible()
    await page.goto(base)
    await expect(page.getByRole('link', { name: /Khung sự kiện/ })).toHaveCount(0)
    await phone.getByRole('button', { name: 'Xuất bản', exact: true }).click()
    await expect(phone.getByText('Đã xuất bản khung.')).toBeVisible()
    await page.reload()
    await page.getByRole('link', { name: /Khung sự kiện/ }).click()
    const boothUrl = page.url()
    const start = page.getByRole('button', { name: 'START', exact: true })
    await expect(start).toBeEnabled({ timeout: 25_000 })
    await input.setInputFiles({ name: 'blue.png', mimeType: 'image/png', buffer: png(0, 255) })
    await phone.getByRole('button', { name: 'Lưu nháp' }).click()
    await expect(phone.getByText('Đã lưu nháp.')).toBeVisible()
    await phone.getByRole('button', { name: 'Xuất bản', exact: true }).click()
    await expect(phone.getByText('Đã xuất bản khung.')).toBeVisible()
    phone.once('dialog', dialog => dialog.accept())
    await phone.getByRole('button', { name: 'Ẩn khỏi menu khách' }).click()
    await expect(phone.getByText('Đã ẩn khung.')).toBeVisible()
    await page.getByRole('combobox', { name: 'TIME BETWEEN SHOTS' }).selectOption('5')
    await start.click()
    await expect(page.getByText('2 / 2', { exact: true })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'DONE — COMPOSE' }).click()
    await expect(page).toHaveURL(/\/result\//, { timeout: 20_000 })
    const [red, , blue] = await page.evaluate(async () => {
      const response = await fetch(`/api/sessions/${location.pathname.split('/').at(-1)}/image`)
      const bmp = await createImageBitmap(await response.blob()); const canvas = document.createElement('canvas')
      canvas.width = bmp.width; canvas.height = bmp.height
      const ctx = canvas.getContext('2d'); ctx.drawImage(bmp, 0, 0)
      return [...ctx.getImageData(20, 20, 1, 1).data]
    })
    expect(red).toBeGreaterThan(200); expect(blue).toBeLessThan(40)
    await page.goto(base)
    await expect(page.getByRole('link', { name: /Khung sự kiện/ })).toHaveCount(0)
    await page.goto(boothUrl)
    await expect(page.getByRole('alert')).toHaveText('Khung này không còn dùng được.')
    await page.goto(`${base}/staff`)
    await page.getByLabel('PIN nhân viên').fill('e2e-frame-pin')
    await page.getByRole('button', { name: 'Mở bảng nhân viên' }).click()
    await page.getByRole('button', { name: 'Khung ảnh', exact: true }).click()
    await page.getByRole('button', { name: 'Khung sự kiện', exact: true }).click()
    await expect(page.getByLabel('Tên khung')).toHaveValue('Khung sự kiện')
    await page.getByLabel('Số ô ảnh').selectOption('4')
    await expect(page.getByRole('button', { name: 'Ô 4', exact: true })).toBeVisible()
    await page.getByLabel('Số ô ảnh').selectOption('6')
    await expect(page.getByRole('button', { name: 'Ô 6', exact: true })).toBeVisible()
    await page.getByLabel('Tên khung').fill('Bản sửa trên máy tính')
    await page.getByRole('button', { name: 'Lưu nháp' }).click()
    await expect(page.getByText('Đã lưu nháp.')).toBeVisible()
    await phone.getByLabel('Tên khung').fill('Bản nháp cũ')
    await phone.getByRole('button', { name: 'Lưu nháp' }).click()
    await expect(phone.getByRole('alert')).toContainText('Bản nháp đã thay đổi')
    await phone.getByRole('button', { name: 'Tải lại bản nháp' }).click()
    await expect(phone.getByLabel('Tên khung')).toHaveValue('Bản sửa trên máy tính')
    await expect(phone.getByLabel('Số ô ảnh')).toHaveValue('6')

    await page.goto(`${base}/booth/robotics-two-gray`)
    await expect(start).toBeEnabled({ timeout: 25_000 })
    const requested = Promise.withResolvers()
    const release = Promise.withResolvers()
    const settled = Promise.withResolvers()
    await page.route('**/api/frames', async route => {
      requested.resolve()
      await release.promise
      try { await route.fulfill({ json: [] }) } catch { /* Request was cancelled on exit. */ }
      finally { settled.resolve() }
    }, { times: 1 })
    await page.keyboard.press('m')
    await requested.promise
    await page.getByRole('button', { name: 'HOME', exact: true }).click()
    const laterFrame = page.locator('a[href^="/booth/"]:not([href="/booth/robotics-two-gray"])').last()
    const newUrl = await laterFrame.getAttribute('href')
    await laterFrame.click()
    release.resolve()
    await settled.promise
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(page).toHaveURL(`${base}${newUrl}`)
  } finally { await phone.close(); await app.close(); await rm(root, { recursive: true, force: true }) }
})
