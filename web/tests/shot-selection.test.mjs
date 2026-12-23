import test from 'node:test'
import assert from 'node:assert/strict'
import { toggleShot, assignSlots, zoomCrop } from '../src/lib/shotSelection.ts'

for (const limit of [2, 4, 6]) {
  test(`chọn đúng ${limit} ô, không phụ thuộc thứ tự bấm`, () => {
    let selected = []
    for (let i = limit * 2 - 1; i >= 0; i -= 2) selected = toggleShot(selected, i, limit)
    assert.deepEqual(selected, [1, 3, 5, 7, 9, 11].slice(0, limit))
    assert.deepEqual(toggleShot(selected, 0, limit), selected)
    selected = toggleShot(selected, 1, limit)
    assert.deepEqual(toggleShot(selected, 0, limit), [0, 3, 5, 7, 9, 11].slice(0, limit))
  })
}

test('ảnh đã chọn được cắt theo ô đích, không phải tỉ lệ lúc chụp', () => {
  const shots = Array.from({ length: 8 }, () => ({ source: { width: 800, height: 600 }, aspect: 1, crop: { x: 100, y: 0, w: 600, h: 600 } }))
  const assigned = assignSlots(shots, [2, 7], [{ w: 100, h: 200 }, { w: 200, h: 100 }])
  assert.deepEqual(assigned.map(s => s.crop), [{ x: 250, y: 0, w: 300, h: 600 }, { x: 0, y: 100, w: 800, h: 400 }])
  assert.equal(assigned[0].source, shots[2].source)
  assert.equal(assigned[1].source, shots[7].source)
  assert.equal(shots[7].aspect, 1)
})

test('thu nhỏ sau khi căn sát góc không làm vùng cắt tràn khỏi ảnh', () => {
  const source = { width: 800, height: 600 }
  const base = { x: 100, y: 0, w: 600, h: 600 }
  assert.deepEqual(zoomCrop(source, base, base, 2), { x: 250, y: 150, w: 300, h: 300 })
  assert.deepEqual(zoomCrop(source, base, { x: 500, y: 300, w: 300, h: 300 }, 1), { x: 200, y: 0, w: 600, h: 600 })
})
