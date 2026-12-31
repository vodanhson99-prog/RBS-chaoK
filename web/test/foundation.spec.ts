import { test, expect, type Page, type Route } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const operator = `http://127.0.0.1:${process.env.RBS_TEST_OPERATOR_PORT ?? 4181}`
const guest = `http://localhost:${process.env.RBS_TEST_OPERATOR_PORT ?? 4181}`
const password = 'fixture-only-password'

async function signIn(page: Page, path: string) {
  await page.goto(operator + path)
  const login = page.getByLabel('Mật khẩu vận hành')
  await expect(login.or(page.getByRole('heading', { name: /Ảnh nhóm|RBS Photobooth|Chọn khung ảnh|Màn hình staff/ }))).toBeVisible()
  if (await login.isVisible()) {
    await login.fill(path === '/staff' ? 'fixture-staff-password' : password)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(login).toBeHidden()
  }
}

async function enablePrint(page: Page) {
  const headers = { Origin: operator }
  expect((await page.request.post(operator + '/api/staff/login', { headers, data: { password: 'fixture-staff-password' } })).ok()).toBeTruthy()
  expect((await page.request.put(operator + '/api/staff/print-settings', { headers, data: { accepting: true } })).ok()).toBeTruthy()
}

async function fixture(page: Page) {
  await enablePrint(page)
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32; canvas.height = 64
    const g = canvas.getContext('2d')!
    g.fillStyle = '#326dc3'; g.fillRect(0, 0, 32, 64)
    return canvas.toDataURL('image/jpeg').split(',')[1]
  })
  const h = { Origin: operator }
  const login = await page.request.post(operator + '/api/login', { headers: h, data: { password } })
  expect(login.status()).toBe(200)
  const made = await page.request.post(operator + '/api/booth/sessions', { headers: h })
  expect(made.status()).toBe(201)
  const { id } = await made.json()
  const saved = await page.request.put(operator + `/api/booth/sessions/${id}/photo`, { headers: { ...h, 'Content-Type': 'image/jpeg' }, data: Buffer.from(jpeg, 'base64') })
  expect(saved.status()).toBe(204)
  const issued = await page.request.post(operator + `/api/booth/sessions/${id}/issue`, { headers: h })
  expect(issued.status()).toBe(200)
  return { id, url: (await issued.json()).url as string }
}

async function openTwoShotCamera(page: Page) {
  await page.getByRole('button', { name: 'Xem khung Robotics Sóc Sơn · Bạc', exact: true }).click()
  await page.getByRole('button', { name: 'Dùng khung này' }).click()
}

test('saved first shot survives reload and finishes the same two-shot draft', async ({ page }) => {
  await signIn(page, '/booth')
  await openTwoShotCamera(page)
  const saved = page.waitForResponse(r => r.url().endsWith('/sources/0') && r.status() === 204)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await saved
  await page.reload()
  await page.getByLabel('Mật khẩu nhân viên vận hành').fill(password)
  await page.getByRole('button', { name: 'Mở lại lượt' }).click()
  await expect(page.getByText('Tấm 2 / 2', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expect(page.getByRole('img', { name: 'QR nhận ảnh' })).toBeVisible({ timeout: 12000 })
})

test('camera stall keeps the first shot and closing a locked draft returns to welcome', async ({ page }) => {
  await signIn(page, '/booth')
  await openTwoShotCamera(page)
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByTestId('capture-cue')).toHaveText('Đã chụp tấm 1 / 2', { timeout: 8000 })
  await page.locator('video').evaluate(video => { Object.defineProperty(video, 'requestVideoFrameCallback', { configurable: true, value: () => 0 }) })
  await expect(page.getByRole('button', { name: 'Kết nối lại camera' })).toBeVisible({ timeout: 8000 })
  await expect(page.getByTestId('capture-cue')).toContainText('Đã giữ 1 tấm')
  await page.getByRole('button', { name: 'Khóa lượt' }).click()
  await expect(page.getByRole('heading', { name: 'Lượt đang khóa' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Kết nối lại camera' })).toHaveCount(0)
  const field = page.getByLabel('Mật khẩu nhân viên vận hành')
  await field.fill('wrong-password')
  await page.getByRole('button', { name: 'Mở lại lượt' }).click()
  await expect(page.getByRole('status')).toHaveText('Mật khẩu vận hành không đúng.')
  await field.fill(password)
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Kết thúc lượt đã khóa' }).click()
  await expect(page.getByRole('heading', { name: 'Chọn khung ảnh' })).toBeVisible()
})

test('retry failed source and recover a lost final response without recapture', async ({ page, browser }) => {
  await signIn(page, '/booth')
  await openTwoShotCamera(page)
  await page.route('**/api/booth/drafts/*/sources/1', (route: Route) => route.fulfill({ status: 502 }), { times: 1 })
  const stored = page.waitForResponse(response => response.url().endsWith('/final') && response.request().method() === 'PUT')
  let url = ''
  await page.route('**/api/booth/drafts/*/final', async route => {
    const saved = await route.fetch()
    if (saved.ok()) url = (await saved.json()).url
    await route.fulfill({ status: 502 })
  }, { times: 1 })
  await page.getByRole('button', { name: 'Bắt đầu chụp' }).click()
  await expect(page.getByText('Chưa lưu được tấm này.', { exact: false })).toBeVisible({ timeout: 14000 })
  await page.getByRole('button', { name: 'Thử lại tấm này' }).click()
  await stored
  await expect(page.getByRole('img', { name: 'Ảnh nhóm đã ghép' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'QR nhận ảnh' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByRole('img', { name: 'QR nhận ảnh' })).toBeVisible()
  await page.getByRole('button', { name: 'Xong', exact: true }).click()
  expect(url.startsWith(guest + '/p/')).toBe(true)
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await phone.goto(url)
    const downloadPromise = phone.waitForEvent('download')
    await phone.getByRole('link', { name: 'Tải ảnh' }).click()
    const download = await downloadPromise
    expect(await readFile((await download.path())!)).toEqual(await (await phone.request.get(url + '/image')).body())
  } finally { await phone.close() }
})
test('guest submits original then sticker, even after a lost response', async ({ page, browser }) => {
  await signIn(page, '/staff')
  const { url } = await fixture(page)
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const mobile = await phone.newPage()
  await mobile.goto(url)
  await mobile.getByRole('button', { name: 'Yêu cầu in bản nguyên' }).click()
  await expect(mobile.getByText(/Bản nguyên.*Chờ thanh toán/)).toBeVisible()
  await mobile.getByRole('button', { name: 'Thêm sticker' }).click()
  await mobile.getByRole('button', { name: 'Ngôi sao' }).click()
  await expect(mobile.getByAltText('Bản xem trước có sticker')).toBeVisible()
  const pattern = '**/api/sessions/*/print-requests'
  await mobile.route(pattern, async route => {
    if (route.request().method() !== 'POST') return route.fallback()
    expect((await route.fetch()).status()).toBe(201)
    await route.abort()
  })
  await mobile.getByRole('button', { name: 'Yêu cầu in bản sticker' }).click()
  await expect(mobile.getByRole('status')).toContainText('Chưa nhận được xác nhận')
  await mobile.unroute(pattern)
  await mobile.getByRole('button', { name: 'Yêu cầu in bản sticker' }).click()
  await expect(mobile.getByText(/Bản sticker.*Chờ thanh toán/)).toBeVisible()
  await mobile.reload()
  await expect(mobile.getByText(/: Chờ thanh toán/)).toHaveCount(2)
  expect((await mobile.request.get(url + '/image')).status()).toBe(200)
  await phone.close()
})

test('failed sticker export leaves download intact', async ({ page }) => {
  await signIn(page, '/staff')
  const { url } = await fixture(page)
  await page.goto(url)
  await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = function(cb) { cb(null) } })
  await page.getByRole('button', { name: 'Thêm sticker' }).click()
  await page.getByRole('button', { name: 'Ngôi sao' }).click()
  await expect(page.getByRole('status')).toContainText('Chưa tạo được bản sticker')
  await expect(page.getByRole('button', { name: 'Yêu cầu in bản sticker' })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Tải ảnh' })).toBeVisible()
  expect((await page.request.get(url + '/download')).status()).toBe(200)
})

test('staff confirms the selection once and can discard an unpaid version', async ({ page }) => {
  await signIn(page, '/staff')
  const { id, url } = await fixture(page)
  await page.goto(url)
  await page.getByRole('button', { name: 'Yêu cầu in bản nguyên' }).click()
  await page.getByRole('button', { name: 'Thêm sticker' }).click()
  await page.getByRole('button', { name: 'Ngôi sao' }).click()
  await page.getByRole('button', { name: 'Yêu cầu in bản sticker' }).click()
  await expect(page.getByText(/Bản sticker.*Chờ thanh toán/)).toBeVisible()
  await page.goto(operator + '/staff')
  const group = page.getByRole('region', { name: `Lượt ${id.slice(0, 8)}` })
  await expect(group.getByRole('img')).toHaveCount(2)
  await group.getByRole('checkbox', { name: 'Chọn Bản nguyên' }).check()
  await group.getByRole('checkbox', { name: 'Chọn Bản sticker' }).check()
  await group.getByLabel('Tổng đã nhận (₫)').fill('20000')
  await group.getByLabel('Phương thức').selectOption('transfer')
  const payment = '**/api/staff/print-payments'
  let firstPayload: unknown
  await page.route(payment, async route => {
    firstPayload = route.request().postDataJSON()
    expect((await route.fetch()).status()).toBe(200)
    await route.abort()
  }, { times: 1 })
  page.once('dialog', dialog => dialog.accept())
  await group.getByRole('button', { name: 'Xác nhận tiền và cho phép in' }).click()
  await expect(group.getByRole('status')).toContainText('Không thu lại')
  await page.reload()
  const replay = page.waitForRequest(request => request.url().endsWith('/api/staff/print-payments'))
  await group.getByRole('button', { name: 'Thử lại xác nhận' }).click()
  expect((await replay).postDataJSON()).toEqual(firstPayload)
  await expect(group.getByText('Được phép in', { exact: true })).toHaveCount(2)
  await expect(group.getByText(/Đã nhận 20\.000 ₫ · Chuyển khoản/)).toHaveCount(2)
  await expect(group.getByRole('button', { name: /Tải bản in có QR/ })).toHaveCount(2)
  const approved = group.getByRole('article').filter({ has: page.getByRole('img', { name: /Bản nguyên · bản/ }) })
  page.once('dialog', dialog => dialog.accept())
  await approved.getByRole('button', { name: /Xác nhận đã kiểm tra và giao/ }).click()
  await expect(approved.getByText(/Đã kiểm tra và giao/)).toBeVisible()
  await page.reload()
  await expect(approved.getByText(/Đã kiểm tra và giao/)).toBeVisible()
  await expect(group.getByText('Đã in', { exact: true })).toHaveCount(0)
  await page.goto(url)
  await expect(page.getByText(/Bản nguyên.*Được phép in/)).toBeVisible()
  await page.getByRole('button', { name: 'Thêm sticker' }).click()
  await page.getByRole('button', { name: 'Trái tim' }).click()
  await page.getByRole('button', { name: 'Yêu cầu in bản sticker' }).click()
  await expect(page.getByText(/Bản sticker.*Chờ thanh toán/)).toBeVisible()
  await page.goto(operator + '/staff')
  page.once('dialog', dialog => dialog.accept())
  await group.getByRole('button', { name: 'Bỏ yêu cầu' }).click()
  await expect(group.getByText('Đã bỏ', { exact: true })).toBeVisible()
  expect((await page.request.get(url + '/download')).status()).toBe(200)
})

test('staff refresh cannot shrink a priced selection', async ({ page, browser }) => {
  await signIn(page, '/staff')
  const { id, url } = await fixture(page)
  await page.goto(url)
  await page.getByRole('button', { name: 'Yêu cầu in bản nguyên' }).click()
  await page.getByRole('button', { name: 'Thêm sticker' }).click()
  await page.getByRole('button', { name: 'Ngôi sao' }).click()
  await page.getByRole('slider', { name: 'Vị trí dọc' }).press('Home')
  await page.getByRole('button', { name: 'Yêu cầu in bản sticker' }).click()
  await expect(page.getByText(/Bản sticker.*Chờ thanh toán/)).toBeVisible()
  await page.goto(operator + '/staff')
  const name = `Lượt ${id.slice(0, 8)}`
  const group = page.getByRole('region', { name })
  await group.getByRole('checkbox', { name: 'Chọn Bản nguyên' }).check()
  await group.getByRole('checkbox', { name: 'Chọn Bản sticker' }).check()
  await group.getByLabel('Tổng đã nhận (₫)').fill('20000')
  await group.getByLabel('Phương thức').selectOption('cash')
  const other = await browser.newContext()
  try {
    const second = await other.newPage()
    await signIn(second, '/staff')
    const same = second.getByRole('region', { name })
    await same.getByRole('checkbox', { name: 'Chọn Bản nguyên' }).check()
    await same.getByLabel('Tổng đã nhận (₫)').fill('10000')
    await same.getByLabel('Phương thức').selectOption('cash')
    second.once('dialog', dialog => dialog.accept())
    await same.getByRole('button', { name: 'Xác nhận tiền và cho phép in' }).click()
    await expect(same.getByText('Được phép in', { exact: true })).toHaveCount(1)
    await page.getByRole('button', { name: 'Cập nhật danh sách' }).click()
    await expect(group.getByText('Được phép in', { exact: true })).toHaveCount(1)
    await group.getByRole('button', { name: 'Xác nhận tiền và cho phép in' }).click()
    await expect(group.getByRole('status')).toContainText('đối soát lại tổng tiền')
    await expect(group.getByText('Chờ thanh toán', { exact: true })).toBeVisible()
  } finally { await other.close() }
})
