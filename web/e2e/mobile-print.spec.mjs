import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

test('phone requests selected photo with sticker; staff receives its rendered pixels', async ({ browser }) => {
  const data = await mkdtemp(join(tmpdir(), 'rbs-mobile-print-'))
  const pin = 'mobile-print-test'
  Object.assign(process.env, { PHOTOBOOTH_DATA_DIR: data, PRINT_STAFF_PIN: pin, CANON_PRINTER_NAME: '' })
  const { app } = await import('../../api/server.mjs?mobile-print')
  const phone = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
  try {
    const base = await app.listen({ port: 0, host: '127.0.0.1' })
    const fixtures = await phone.evaluate(() => [[90,160], [240,180]].map(([w,h]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h)
      return c.toDataURL('image/jpeg').split(',')[1]
    }))
    const [strip, shot] = fixtures.map(s => Buffer.from(s, 'base64'))
    const created = await phone.request.post(`${base}/api/sessions`, { headers: { 'content-type': 'image/jpeg' }, data: strip })
    const { token, editKey } = await created.json()
    const lengths = Buffer.alloc(28); lengths.writeUInt32BE(strip.length, 0); lengths.writeUInt32BE(shot.length, 4)
    const packed = await phone.request.put(`${base}/api/sessions/${token}/bundle`, { headers: { 'content-type': 'application/octet-stream', authorization: `Bearer ${editKey}` }, data: Buffer.concat([lengths, strip, shot]) })
    expect(packed.ok()).toBe(true)
    await phone.goto(`${base}/p/${token}`)
    await phone.getByRole('combobox').selectOption({ label: 'Ảnh 1' })
    await phone.getByRole('button', { name: 'Thêm sticker', exact: true }).click()
    await phone.getByRole('button', { name: 'Thêm Tên lửa' }).click()
    await phone.getByRole('button', { name: 'Tạo bản có sticker' }).click()
    await phone.getByLabel('Tên của bạn').fill('MobileGuest')
    const response = phone.waitForResponse(r => r.url().includes('/print-request?') && r.request().method() === 'POST')
    await phone.getByRole('button', { name: 'Gửi yêu cầu in', exact: true }).click()
    expect((await response).ok()).toBe(true)
    const auth = await phone.request.post(`${base}/api/staff/login`, { data: { pin } })
    const status = await phone.request.get(`${base}/api/staff/status`, { headers: { authorization: `Bearer ${(await auth.json()).token}` } })
    const { jobs } = await status.json(); expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ status: 'requested', attempts: 0, name: 'MobileGuest' })
    const file = await readFile(join(data, 'print-queue', jobs[0].file))
    const pixels = await phone.evaluate(async src => {
      const image = new Image(); image.src = `data:image/jpeg;base64,${src}`; await image.decode()
      const c = document.createElement('canvas'); c.width = image.width; c.height = image.height
      const ctx = c.getContext('2d'); ctx.drawImage(image, 0, 0)
      return { w: c.width, h: c.height, hasSticker: ctx.getImageData(0, 0, c.width, c.height).data.some(v => v < 200) }
    }, file.toString('base64'))
    expect(pixels).toEqual({ w: 240, h: 180, hasSticker: true })
    expect(await (await phone.request.get(`${base}/api/sessions/${token}/image`)).body()).toEqual(strip)
    await phone.goto(`${base}/staff`)
    await phone.getByLabel('PIN nhân viên', { exact: true }).fill(pin)
    await phone.getByRole('button', { name: 'Mở bảng nhân viên' }).click()
    await phone.getByRole('button', { name: 'Hàng đợi in' }).click()
    const row = phone.getByRole('listitem').filter({ hasText: 'MobileGuest' })
    await row.getByRole('button', { name: /duyệt in/i }).click()
    await expect(row.getByRole('button', { name: /Xác nhận đã in/ })).toBeVisible()
  } finally { await phone.close(); await app.close(); await rm(data, { recursive: true, force: true }) }
})
