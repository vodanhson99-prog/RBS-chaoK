import { expect, test } from '@playwright/test'

const origin = `http://127.0.0.1:${process.env.RBS_TEST_OPERATOR_PORT ?? 4181}`

test('welcome, preview and fullscreen capture use one guest flow', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(origin + '/welcome')
  await page.getByLabel('Mật khẩu vận hành').fill('fixture-only-password')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  const theme = page.getByRole('button', { name: 'LAB RBS', exact: true })
  await expect(theme).toHaveAttribute('aria-pressed', 'false')
  await theme.click()
  await page.reload()
  await expect(theme).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('booth-welcome.png') })
  await Promise.all([page.waitForURL('**/booth'), page.getByRole('button', { name: 'Let’s go!' }).click()])
  await expect(page.getByRole('heading', { name: 'Chọn khung ảnh' })).toBeFocused()
  await expect(page.getByLabel('Lọc')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const tile = page.getByRole('button', { name: 'Xem khung My Team', exact: true })
  await tile.click()
  const preview = page.getByRole('dialog', { name: 'My Team' })
  await expect(preview.locator('canvas')).toBeVisible()
  await preview.getByRole('button', { name: 'Thứ tự chụp' }).click()
  await expect(preview.getByText('4', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tile).toBeFocused()
  await tile.click()
  await preview.getByRole('button', { name: 'Dùng khung này' }).click()
  const stage = page.getByTestId('stage')
  await expect(stage).toHaveAttribute('data-phase', 'ready')
  await expect(stage).toHaveAttribute('data-theme', 'lab')
  await expect(stage.getByText('Tấm 1 / 4')).toBeVisible()
  await expect(page.getByTestId('capture-cue')).toContainText('Vẽ chữ S bằng ngón trỏ', { timeout: 12000 })
  await expect(page.locator('video')).toHaveCSS('object-fit', 'contain')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('capture-cue')).toHaveText('5')
  await page.getByRole('button', { name: 'Hủy đếm' }).click()
  await stage.locator('.tap-camera').click()
  await expect(stage).toHaveAttribute('data-phase', 'countdown')
})

test('staff skips welcome and starts a complete two-shot QR session', async ({ page, request }, info) => {
  const headers = { Origin: origin }
  expect((await request.post(origin + '/api/staff/login', { headers, data: { password: 'fixture-staff-password' } })).ok()).toBeTruthy()
  const settings = origin + '/api/staff/capture-settings'
  expect((await request.put(settings, { headers, data: { welcomeEnabled: false, captureInterval: 5 } })).ok()).toBeTruthy()
  try {
    expect((await request.put(origin + '/api/staff/print-settings', { headers, data: { accepting: true } })).ok()).toBeTruthy()
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(origin + '/booth')
    await page.getByLabel('Mật khẩu vận hành').fill('fixture-only-password')
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(page.getByRole('heading', { name: 'Chọn khung ảnh' })).toBeVisible()
    await page.getByRole('button', { name: 'Xem khung Robotics Sóc Sơn · Bạc', exact: true }).click()
    await page.getByRole('button', { name: 'Dùng khung này' }).click()
    const stage = page.getByTestId('stage')
    await expect(stage).toHaveAttribute('data-phase', 'ready')
    await expect(stage.getByText('Tấm 1 / 2')).toBeVisible()
    await page.screenshot({ path: info.outputPath('booth-camera.png') })
    await expect.poll(async () => {
      if (await stage.getAttribute('data-phase') !== 'ready') return true
      await request.put(settings, { headers, data: { start: true } })
      return false
    }, { intervals: [800, 800, 800], timeout: 5000 }).toBe(true)
    await expect(page.getByRole('img', { name: 'QR nhận ảnh' })).toBeVisible({ timeout: 20000 })
    await expect(page.getByRole('img', { name: 'Ảnh nhóm đã ghép' })).toBeVisible()
    await page.screenshot({ path: info.outputPath('booth-qr.png') })
    const created = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/print-requests'))
    await page.getByRole('button', { name: 'Yêu cầu in', exact: true }).click()
    const createdResponse = await created
    const item = await createdResponse.json()
    const sessionId = new URL(createdResponse.url()).pathname.split('/').at(-2)
    const qrUrl = `${origin}/api/staff/print-requests/${item.id}/qr`
    expect((await page.request.get(qrUrl)).status()).toBe(401)
    expect((await request.get(qrUrl)).status()).toBe(404)
    const payment = { confirmationId: crypto.randomUUID(), sessionId, requestIds: [item.id], method: 'cash', amountVnd: 1000 }
    const paid = await request.post(origin + '/api/staff/print-payments', { headers, data: payment })
    expect(paid.ok(), await paid.text()).toBeTruthy()
    const printedQr = await request.get(qrUrl)
    expect(printedQr.headers()['content-type']).toBe('image/png')
    const visibleQr = await page.getByRole('img', { name: 'QR nhận ảnh' }).getAttribute('src')
    expect(`data:image/png;base64,${(await printedQr.body()).toString('base64')}`).toBe(visibleQr)
    await page.getByRole('button', { name: 'Xong', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Cảm ơn bạn đã ghé RBS!' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Chọn khung ảnh' })).toBeVisible()
  } finally {
    await request.put(settings, { headers, data: { welcomeEnabled: true } })
  }
})
