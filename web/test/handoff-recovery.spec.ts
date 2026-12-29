import { test, expect, type Page } from '@playwright/test'

const operator = `http://127.0.0.1:${process.env.RBS_TEST_OPERATOR_PORT ?? 4181}`

async function invite(page: Page) {
  await page.goto(operator + '/booth')
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32; canvas.height = 64
    canvas.getContext('2d')!.fillRect(0, 0, 32, 64)
    return canvas.toDataURL('image/jpeg').split(',')[1]
  })
  const headers = { Origin: operator }
  expect((await page.request.post(operator + '/api/login', { headers, data: { password: 'fixture-only-password' } })).ok()).toBeTruthy()
  const draft = await page.request.post(operator + '/api/booth/drafts', { headers, data: { slots: 2 } })
  expect(draft.ok()).toBeTruthy()
  const { id } = await draft.json()
  for (let i = 0; i < 4; i++) {
    expect((await page.request.put(operator + `/api/booth/drafts/${id}/sources/${i}`, {
      headers: { ...headers, 'Content-Type': 'image/jpeg' }, data: Buffer.from(image, 'base64'),
    })).ok()).toBeTruthy()
  }
  const response = await page.request.post(operator + `/api/booth/drafts/${id}/invite`, { headers })
  expect(response.ok()).toBeTruthy()
  return (await response.json()).url as string
}

test('phone retries only missing original and keeps ownership across reload', async ({ page, browser }) => {
  const url = await invite(page)
  const context = await browser.newContext()
  const phone = await context.newPage()
  let firstSourceRequests = 0
  await phone.route('**/api/edit/*/sources/*', async route => {
    if (route.request().url().endsWith('/0')) firstSourceRequests++
    if (route.request().url().endsWith('/1') && firstSourceRequests === 1) {
      await route.fulfill({ status: 503 }); return
    }
    await route.continue()
  }, { times: 2 })
  await phone.goto(url)
  await expect(phone.getByRole('alert')).toContainText('Chưa nhận đủ ảnh')
  await phone.getByRole('button', { name: 'Thử lại' }).click()
  await expect(phone.getByRole('button', { name: 'Xem trước thành phẩm' })).toBeVisible()
  expect(firstSourceRequests).toBe(1)
  await phone.reload()
  await expect(phone.getByRole('button', { name: 'Xem trước thành phẩm' })).toBeVisible()
  await context.close()
})

test('phone does not claim when durable storage is unavailable', async ({ page, browser }) => {
  const url = await invite(page)
  const context = await browser.newContext()
  await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } })
  })
  const phone = await context.newPage()
  let claims = 0
  await phone.route('**/api/edit/*/claim', async route => { claims++; await route.continue() })
  await phone.goto(url)
  await expect(phone.getByRole('alert')).toContainText('Không thể lưu quyền nhận ảnh')
  expect(claims).toBe(0)
  await context.close()
})
