import { expect, test } from '@playwright/test'

test('preview keeps the full source and controls stay at edges', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/preview/')
  const stage = page.getByTestId('stage')
  const media = page.getByTestId('preview-content')
  const first = (await media.boundingBox())!
  expect(first.width * first.height).toBeGreaterThanOrEqual(.9 * 1440 * 900)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/preview/?aspect=1.3333333333333333')
  const box = (await media.boundingBox())!
  expect(Math.abs(box.width - box.height * 4 / 3)).toBeLessThanOrEqual(1)
  expect(box.x).toBeGreaterThan(0)
  expect(box.x + box.width).toBeLessThan(1366)
  await page.setViewportSize({ width: 640, height: 480 })
  const left = (await page.getByRole('button', { name: 'Quay lại' }).boundingBox())!
  const right = (await page.getByRole('button', { name: 'Bắt đầu chụp' }).boundingBox())!
  expect(Math.min(left.height, right.height)).toBeGreaterThanOrEqual(48)
  expect(left.x).toBeLessThan(24)
  expect(640 - right.x - right.width).toBeLessThan(24)
  expect(await stage.evaluate(el => el.scrollHeight)).toBe(480)
  await page.setViewportSize({ width: 900, height: 900 })
  await page.goto('/preview/?aspect=1.7777777777777777')
  await expect.poll(async () => {
    const m = (await media.boundingBox())!, c = (await page.getByTestId('capture-cue').boundingBox())!
    return c.y >= m.y + m.height
  }).toBe(true)
})

test('first-time guest can complete the capture UI', async ({ page }) => {
  await page.goto('/preview/?fast')
  const cue = page.getByTestId('capture-cue')
  await expect(cue).toContainText('Đứng gọn')
  await expect(page.getByText('Cả lượt khoảng 22 giây · 5 giây mỗi tấm')).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByRole('button', { name: 'Hủy đếm' })).toBeVisible()
  await expect(cue).toHaveText('Đã chụp tấm 1 / 4')
  const confirm = page.getByRole('button', { name: 'Dùng ảnh này' })
  await confirm.click()
  await expect(cue).toContainText('Đang lưu')
  await expect(cue).toHaveText('Đã lưu tại booth')
  await page.getByLabel('Tình huống').selectOption('deliverable')
  await page.getByRole('button', { name: 'Nhận ảnh' }).click()
  await expect(page.getByTestId('last-action')).toHaveText('{"type":"open-delivery"}')
})

test('countdown interruption requires explicit recovery', async ({ page }) => {
  await page.goto('/preview/')
  const scenario = page.getByLabel('Tình huống'), cue = page.getByTestId('capture-cue')
  await scenario.selectOption('opening')
  await expect(cue).toContainText('Đang mở camera')
  await expect(page.getByRole('button', { name: 'Bắt đầu chụp' })).toHaveCount(0)
  await scenario.selectOption('error')
  await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0)
  await scenario.selectOption('retry')
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await scenario.selectOption('lost')
  await expect(cue).toHaveText('Chưa chụp tấm này. Đã giữ 2 tấm trước.')
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toHaveCount(0)
  await scenario.selectOption('recovered')
  await expect(page.getByTestId('starts')).toHaveText('1')
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expect(page.getByTestId('starts')).toHaveText('2')
})

test('retake failure preserves original and local save is not delivery', async ({ page }) => {
  await page.goto('/preview/?fail-retake')
  await page.getByLabel('Tình huống').selectOption('review')
  const shot = page.getByRole('button', { name: 'Tấm 2', exact: true })
  await shot.click()
  await page.getByRole('button', { name: 'Chụp lại tấm 2' }).click()
  await expect(page.getByTestId('last-action')).toHaveText('{"type":"retake","shot":2}')
  await expect(shot).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('sample-image')).toBeVisible()
  await expect(page.getByTestId('capture-cue')).toContainText('Đã giữ ảnh trước')
  await page.getByRole('button', { name: 'Dùng ảnh này' }).click()
  await expect(page.getByRole('button', { name: 'Nhận ảnh' })).toHaveCount(0)
  await expect(page.getByTestId('capture-cue')).toHaveText('Đã lưu tại booth')
  await expect(page.getByRole('button', { name: 'Nhận ảnh' })).toHaveCount(0)
})

test('keyboard focus follows actions without jumping during countdown', async ({ page }) => {
  await page.goto('/preview/')
  const back = page.getByRole('button', { name: 'Quay lại' }), start = page.getByRole('button', { name: 'Bắt đầu chụp' }), cancel = page.getByRole('button', { name: 'Hủy đếm' }), cue = page.getByTestId('capture-cue')
  await back.focus()
  await page.keyboard.press('Tab')
  await expect(start).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(cancel).toBeFocused()
  await expect(cue).toHaveText('2')
  await expect(page.getByRole('status')).toHaveText('Tấm 1 trên 4, còn 2 giây.')
  await expect(cancel).toBeFocused()
  for (let i = 0; i < 2; i++) await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(page.getByTestId('starts')).toHaveText('1')
  await expect(start).toBeFocused()
  await expect(page.getByTestId('last-action')).toHaveText('{"type":"cancel-countdown"}')
})

test('final countdown cue stays accessible and clears on cancellation', async ({ page }) => {
  await page.goto('/preview/')
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByTestId('capture-cue')).toHaveText('1')
  await expect(page.getByText('Chuẩn bị chụp!', { exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Chuẩn bị chụp. Tấm 1 trên 4, còn 1 giây.')
  await page.getByRole('button', { name: 'Hủy đếm' }).click()
  await expect(page.getByRole('status')).toHaveText('Đứng gọn trong vùng xem trước.')
  await expect(page.getByText('Chuẩn bị chụp!', { exact: true })).toHaveCount(0)
})

test('tiny landscape keeps guidance and touch targets visible', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 240 })
  await page.goto('/preview/')
  const cue = (await page.getByTestId('capture-cue').boundingBox())!
  const back = (await page.getByRole('button', { name: 'Quay lại' }).boundingBox())!
  const start = (await page.getByRole('button', { name: 'Bắt đầu chụp' }).boundingBox())!
  expect(cue.y).toBeGreaterThanOrEqual(0)
  expect(cue.y + cue.height).toBeLessThanOrEqual(back.y)
  for (const button of [back, start]) {
    expect(button.width).toBeGreaterThanOrEqual(48)
    expect(button.height).toBeGreaterThanOrEqual(48)
    expect(button.y + button.height).toBeLessThanOrEqual(240)
  }
})

test('themes preserve controls and delivery state', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/preview/?fast')
  const theme = page.getByLabel('Theme'), back = page.getByRole('button', { name: 'Quay lại' }), start = page.getByRole('button', { name: 'Bắt đầu chụp' })
  const before = [await back.boundingBox(), await start.boundingBox()]
  const colors = new Set<string>()
  for (const name of ['seoul', 'magazine', 'arcade']) {
    await theme.selectOption(name)
    colors.add(await start.evaluate(el => getComputedStyle(el).backgroundColor))
    expect([await back.boundingBox(), await start.boundingBox()]).toEqual(before)
  }
  expect(colors.size).toBe(3)
  await back.focus()
  await page.keyboard.press('Tab')
  await expect(start).toBeFocused()
  await page.keyboard.press('Enter')
  const confirm = page.getByRole('button', { name: 'Dùng ảnh này' })
  await expect(confirm).toBeVisible({ timeout: 5000 })
  await confirm.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('capture-cue')).toHaveText('Đã lưu tại booth')
  for (const name of ['seoul', 'magazine', 'arcade']) {
    await theme.selectOption(name)
    await expect(page.getByRole('button', { name: 'Nhận ảnh' })).toHaveCount(0)
  }
})
