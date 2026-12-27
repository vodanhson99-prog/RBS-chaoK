import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

test('manual confirmation reaches both booth result and guest QR without a reload', async ({ page, browser }) => {
  const data = await mkdtemp(join(tmpdir(), 'rbs-print-status-'))
  const pin = 'print-test-pin'
  Object.assign(process.env, { PHOTOBOOTH_DATA_DIR: data, PRINT_STAFF_PIN: pin, CANON_PRINTER_NAME: '' })
  const { app } = await import('../../api/server.mjs?print-status')
  try {
    const base = await app.listen({ port: 0, host: '127.0.0.1' })
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aO8AAAAASUVORK5CYII=', 'base64')
    const created = await page.request.post(`${base}/api/sessions`, { headers: { 'content-type': 'image/png' }, data: png })
    const { token } = await created.json()
    const queued = await page.request.post(`${base}/api/print`, { data: { token, pin, customerName: 'Guest' } })
    expect(queued.ok()).toBe(true)
    const result = await browser.newPage(), guest = await browser.newPage()
    try {
      await result.goto(`${base}/result/${token}`)
      await guest.goto(`${base}/p/${token}`)
      for (const screen of [result, guest]) await expect(screen.getByText(/Chưa in/)).toBeVisible()
      await page.goto(`${base}/staff`)
      await page.getByLabel('PIN nhân viên', { exact: true }).fill(pin)
      await page.getByRole('button', { name: 'Mở bảng nhân viên' }).click()
      await page.getByRole('button', { name: 'Hàng đợi in' }).click()
      const job = page.getByRole('listitem').filter({ hasText: 'Guest' })
      await expect(job.getByText('Chưa in', { exact: true })).toBeVisible()
      await job.getByRole('button', { name: 'Xác nhận đã in cho Guest' }).click()
      await expect(job.getByText('Đã in', { exact: true })).toBeVisible()
      for (const screen of [result, guest]) {
        await screen.bringToFront()
        await expect(screen.getByText(/Đã in/)).toBeVisible({ timeout: 15000 })
      }
    } finally { await result.close(); await guest.close() }
  } finally { await app.close(); await rm(data, { recursive: true, force: true }) }
})
