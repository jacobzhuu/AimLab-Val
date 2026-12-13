import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Vector3 } from 'three'
import { createMarker } from '../src/marker.js'
import { createViewmodel } from '../src/viewmodel.js'
import { session, advance, beginReload, shoot, switchSlot, refill } from '../src/training.js'

function rig() {
  const previous = globalThis.document
  const ctx = {
    fillRect() {},
    clearRect() {},
    fillText() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  try {
    const prop = createViewmodel()
    prop.setIvory(true)
    prop.setIvory(false)
    return prop
  } finally {
    if (!previous) delete globalThis.document
    else globalThis.document = previous
  }
}

test('two devices can be recovered separately at the right floor height', () => {
  const scene = new Scene()
  const prop = rig()
  const marker = createMarker(scene, prop)
  const p = new Vector3(0, 1.66, 10.34)
  assert.equal(marker.put(3, p, 0, 0), false)
  assert.equal(marker.put(1, p, 0, 0), true)
  assert.equal(marker.near(p), 1)
  assert.equal(marker.missing(1), true)
  assert.equal(marker.near(p.clone().addScalar(5)), 0)
  const upper = p.clone().setY(6.06)
  assert.ok(marker.put(2, upper, 4.4, 0))
  marker.update(1.2)
  assert.equal(marker.near(upper), 2)
  assert.equal(marker.near(p), 1)
  for (const [i, object] of scene.children.entries()) {
    const box = new Box3().setFromObject(object, true)
    const floor = i ? 4.4 : 0
    assert.ok(box.min.y >= floor && box.max.y < floor + 0.35)
  }
  marker.collect(1)
  assert.equal(marker.near(p), 0)
  assert.equal(marker.near(upper), 2)
  marker.reset()
  assert.equal(marker.near(upper), 0)
})

test('three avatars and three slots keep finite transforms while swapping, inspecting and casting', () => {
  const prop = rig()
  for (let avatar = 0; avatar < 3; avatar++)
    for (let slot = 1; slot <= 3; slot++) {
      for (let frame = 0; frame <= 20; frame++) {
        const t = frame / 20
        const motion = {
          avatar,
          slot,
          swap: Math.sin(Math.PI * t),
          inspect: t,
          ability: 1 - t,
          recoil: t,
          reload: t,
          moving: 1,
          airborne: 1 - t,
          swayX: 1 - 2 * t,
          swayY: 2 * t - 1,
          left: !!(frame % 2),
        }
        prop.update(1 / 60, t, motion)
        prop.group.updateMatrixWorld(true)
        prop.group.traverseVisible((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      }
    }
})

test('charge is deducted from the selected reserve only after a successful refill', () => {
  const s = session('free')
  shoot(s, null)
  assert.equal(beginReload(s, false), true)
  advance(s, refill * 0.4)
  switchSlot(s, 2)
  advance(s, 0.4)
  assert.deepEqual(s.reserve, [50, 24, 0])
  shoot(s, null)
  beginReload(s, false)
  advance(s, refill)
  assert.deepEqual(s.reserve, [50, 23, 0])
  switchSlot(s, 1)
  assert.equal(s.ammo, 24)
  beginReload(s, false)
  advance(s, refill)
  assert.deepEqual(s.reserve, [49, 23, 0])
  s.ammo = 0
  s.reserve[0] = 0
  beginReload(s, false)
  assert.equal(s.resupplying, true)
  advance(s, refill)
  assert.equal(s.ammo, 25)
  assert.equal(s.reserve[0], 50)
})
