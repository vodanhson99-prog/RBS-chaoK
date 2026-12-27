import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initTheme, setTheme } from '../src/lib/theme.ts'

test('booth remembers Lab, defaults to Tết, still switches without storage', () => {
  const dataset = {}
  let stored = 'unknown'
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  globalThis.document = { documentElement: { dataset } }
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: () => stored, setItem: (_, value) => { stored = value },
    } })
    initTheme(); assert.equal(dataset.theme, 'tet')
    setTheme('lab'); delete dataset.theme
    initTheme(); assert.equal(dataset.theme, 'lab')
    setTheme('tet'); assert.equal(stored, 'tet')
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('blocked') } })
    initTheme(); setTheme('lab'); assert.equal(dataset.theme, 'lab')
  } finally {
    delete globalThis.document
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }
})
