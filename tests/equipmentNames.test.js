import test from 'node:test'
import assert from 'node:assert/strict'
import { devices, defaults, restoreSettings } from '../src/gameplay/training.js'

test('each slot has exactly its assigned display name and category', () => {
  assert.deepEqual(devices.map(({ id, name, title }) => [id, name, title]), [
    [1, '盖亚的复仇', '主武器'],
    [2, '紫阙金琅', '副武器'],
    [3, '黑波之刃', '近战武器'],
  ])
  assert.equal(Object.hasOwn(defaults, 'ivory'), false)
})

test('legacy skin preferences are discarded without resetting unrelated preferences', () => {
  for (const ivory of [0, 1, 2]) {
    const saved = { ivory, left: 1, volume: 0, sensitivity: 0.65 }
    assert.deepEqual(restoreSettings(saved), { ...defaults, left: 1, volume: 0, sensitivity: 0.65 })
    assert.equal(saved.ivory, ivory)
  }
})
