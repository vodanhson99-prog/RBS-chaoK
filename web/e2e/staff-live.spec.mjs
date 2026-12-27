import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

test('staff phone receives video and controls a booth without replacing saved shots', async ({ page, browser }) => {
  const root = await mkdtemp(join(tmpdir(), 'rbs-staff-e2e-'))
  Object.assign(process.env, { PHOTOBOOTH_DATA_DIR: root, PRINT_STAFF_PIN: 'e2e-staff-pin', CANON_PRINTER_NAME: '', STAFF_ORIGIN: '' })
  const { app } = await import('../../api/server.mjs?staff-live-e2e')
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const base = await app.listen({ port: 0, host: '127.0.0.1' })
    for (const target of [page, phone]) await target.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort())
    await page.addInitScript(() => {
      const devices = navigator.mediaDevices
      const acquire = devices.getUserMedia.bind(devices)
      const enumerate = devices.enumerateDevices.bind(devices)
      let track
      devices.getUserMedia = async options => {
        const backup = options.video?.deviceId?.exact === 'backup-camera'
        const stream = await acquire(backup ? { ...options, video: { ...options.video, deviceId: undefined } } : options)
        track = stream.getVideoTracks()[0]
        if (backup) {
          const settings = track.getSettings.bind(track)
          track.getSettings = () => ({ ...settings(), deviceId: 'backup-camera' })
        }
        return stream
      }
      devices.enumerateDevices = async () => [...await enumerate(), { kind: 'videoinput', deviceId: 'backup-camera', label: 'Backup camera' }]
      window.disconnectTestCamera = () => { track.stop(); track.dispatchEvent(new Event('ended')) }
    })
    await page.goto(`${base}/booth/robotics-two-gray`)
    await expect(page.getByRole('button', { name: 'START', exact: true })).toBeEnabled({ timeout: 25_000 })
    await page.getByRole('button', { name: 'Ghép staff' }).click()
    const dialog = page.getByRole('dialog', { name: 'Ghép staff' })
    await dialog.getByLabel('PIN nhân viên').fill('invalid-pin')
    await dialog.getByRole('button', { name: 'Tạo mã ghép' }).click()
    await expect(dialog.getByRole('alert')).toContainText('PIN không đúng')
    await dialog.getByLabel('PIN nhân viên').fill('e2e-staff-pin')
    await dialog.getByRole('button', { name: 'Tạo mã ghép' }).click()
    await expect(dialog.getByAltText('QR ghép staff')).toBeVisible()
    const staffUrl = await dialog.getByRole('link', { name: 'Mở staff trong tab mới' }).getAttribute('href')
    await dialog.getByRole('button', { name: 'Đóng' }).click()
    await phone.goto(staffUrl)
    await phone.getByLabel('PIN nhân viên').fill('e2e-staff-pin')
    await phone.getByRole('button', { name: 'Mở bảng nhân viên' }).click()
    await phone.getByRole('button', { name: 'Ghép booth' }).click()
    const video = phone.getByLabel('Video từ camera booth')
    await expect.poll(() => video.evaluate(v => v.currentTime).catch(() => 0), { timeout: 20_000 }).toBeGreaterThan(0)
    const start = phone.getByRole('button', { name: 'Chụp tay' })
    await video.evaluate(v => v.pause())
    await expect(phone.getByRole('button', { name: 'Kết nối lại video' })).toBeVisible()
    await expect(start).toBeEnabled()
    await video.evaluate(v => v.play())
    await expect(phone.getByRole('button', { name: 'Kết nối lại video' })).toBeHidden()
    await start.click()
    const first = phone.getByRole('button', { name: 'Chụp lại ô 1' }).locator('img')
    await expect(first).toBeVisible({ timeout: 12_000 })
    const before = await first.getAttribute('src')
    await phone.getByRole('button', { name: 'Hủy đếm ngược' }).click()
    await expect(start).toBeEnabled()
    await expect(first).toHaveAttribute('src', before)
    await phone.context().setOffline(true)
    await expect(phone.getByText('Booth mất kết nối hoặc đang đồng bộ.')).toBeVisible()
    await phone.context().setOffline(false)
    await expect(start).toBeEnabled({ timeout: 12_000 })
    await expect(first).toHaveAttribute('src', before, { timeout: 15_000 })
    await start.click()
    await expect(phone.getByRole('button', { name: 'Hủy đếm ngược' })).toBeEnabled()
    await page.evaluate(() => window.disconnectTestCamera())
    await expect(phone.getByText('Camera lỗi. Chọn nguồn khác để chụp tiếp.')).toBeVisible()
    await expect(start).toBeDisabled()
    await phone.getByLabel('Camera trên máy booth').selectOption('backup-camera')
    await phone.getByRole('button', { name: 'Đổi camera' }).click()
    await expect(phone.getByRole('status').filter({ hasText: 'Backup camera · 1/2 ảnh' })).toBeVisible({ timeout: 15_000 })
    await expect(start).toBeEnabled()
    await expect(first).toHaveAttribute('src', before)
    await start.click()
    await expect(page.getByText('2 / 2', { exact: true })).toBeVisible({ timeout: 12_000 })
    await phone.getByRole('button', { name: 'Khóa bảng' }).click()
    await expect(video).toHaveCount(0)
    await phone.getByLabel('PIN nhân viên').fill('e2e-staff-pin')
    await phone.getByRole('button', { name: 'Mở bảng nhân viên' }).click()
    await expect.poll(() => video.evaluate(v => v.currentTime).catch(() => 0), { timeout: 20_000 }).toBeGreaterThan(0)
    await expect(first).toHaveAttribute('src', before)
    const arrived = Promise.withResolvers()
    const deliver = Promise.withResolvers()
    const delivered = Promise.withResolvers()
    await page.route('**/api/staff/live/booth-sync', async route => {
      const response = await route.fetch()
      const body = await response.json()
      if (body.command?.action === 'retake') { arrived.resolve(); await deliver.promise }
      try { await route.fulfill({ response }) } catch { /* Client can abort stale sync. */ }
      finally { if (body.command?.action === 'retake') delivered.resolve() }
    })
    await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent === 'Ghép staff').click())
    await dialog.getByLabel('PIN nhân viên').fill('e2e-staff-pin')
    await phone.getByRole('button', { name: 'Chụp lại ô 1' }).click()
    await arrived.promise
    const revoked = page.waitForResponse(r => r.url().endsWith('/api/staff/live/revoke'))
    await dialog.getByRole('button', { name: 'Thu hồi ghép' }).evaluate(button => button.click())
    expect((await revoked).ok()).toBe(true)
    await expect(dialog.getByRole('button', { name: 'Đóng' })).toBeEnabled()
    deliver.resolve()
    await delivered.promise
    await page.unroute('**/api/staff/live/booth-sync')
    await expect(phone.getByText('Ghép đã hết hạn. Lấy mã mới ở booth.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Đóng' }).click()
    await expect(page.getByRole('button', { name: 'CANCEL RETAKE' })).toHaveCount(0)
    await page.getByRole('button', { name: 'DONE — COMPOSE' }).click()
    await expect(page).toHaveURL(/\/result\/[A-Za-z0-9_-]{12}$/, { timeout: 20_000 })
  } finally {
    await phone.close(); await app.close(); await rm(root, { recursive: true, force: true })
  }
})
