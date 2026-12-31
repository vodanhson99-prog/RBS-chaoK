import assert from 'node:assert/strict'
import { isSStroke } from '../src/app/sGesture.ts'

const curve = [0, .07, .12, .14, .09, .02, -.04, -.05, -.01, .05, .1]
const stroke = curve.map((x, i) => ({ x: .4 + x, y: .2 + i * .025, at: i * 90 }))
assert.equal(isSStroke(stroke), true)
assert.equal(isSStroke(stroke.map(p => ({ ...p, x: 1 - p.x }))), true)
assert.equal(isSStroke(stroke.map((p, i) => ({ ...p, x: .3 + i * .02 }))), false)
assert.equal(isSStroke(stroke.map(p => ({ ...p, y: .5 }))), false)
assert.equal(isSStroke(stroke.map(p => ({ ...p, at: p.at * 4 }))), false)
