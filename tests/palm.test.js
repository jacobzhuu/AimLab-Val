import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'

test('the side display opens four fingers, lifts only the index on the turn, and resets on interruption', () => {
  const previous = globalThis.document
  const gradient = { addColorStop() {} }
  const ctx = { fillRect() {}, clearRect() {}, fillText() {}, createRadialGradient: () => gradient }
  let model
  try {
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
    model = createViewmodel()
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
  const digits = Array.from({ length: 4 }, (_, i) => model.group.getObjectByName('Flex ' + i))
  const thumb = model.group.getObjectByName('Thumb flex')
  const sample = (inspect, slot = 2) => {
    model.update(0, 1, { slot, inspect })
    return digits.map((d) => d.parent.children[0].morphTargetInfluences[0])
  }
  const idle = sample(0)
  const opening = sample(0.11)
  assert.ok(opening[0] > opening[1] && opening[1] > opening[2] && opening[2] > opening[3])
  assert.ok(sample(0.25).every((x) => x > 0.7))
  assert.ok(thumb.rotation.x > 1)
  assert.deepEqual(sample(0.62), [1, 0, 0, 0])
  assert.deepEqual(sample(1), idle)
  sample(0.21)
  assert.deepEqual(sample(0.21, 1), idle)
  model.setCustom(new Group(), 'side')
  assert.deepEqual(sample(0.25), idle)
  model.setCustom(null, 'side')
  for (let i = 0; i <= 186; i++) {
    assert.ok(sample(i / 186).every((w) => w >= 0 && w <= 1))
    for (const d of digits) {
      const mesh = d.parent.children[0]
      for (const key of ['position', 'normal']) {
        assert.equal(mesh.geometry.attributes[key].count, mesh.geometry.morphAttributes[key][0].count)
      }
    }
  }
})
