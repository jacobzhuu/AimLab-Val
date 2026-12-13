import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Scene, Vector3 } from 'three'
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

test('one agent and three slots keep finite transforms while swapping, inspecting and casting', () => {
  const prop = rig()
  for (const ability of [0, 1, 2])
    for (let slot = 1; slot <= 3; slot++) {
      for (let frame = 0; frame <= 20; frame++) {
        const t = frame / 20
        const motion = {
          storm: ability === 2 ? 1 : 0,
          blades: 5,
          volley: t,
          swing: t,
          slot,
          swap: Math.sin(Math.PI * t),
          inspect: t,
          ability: ability === 1 ? 1 - t : 0,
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

test('three equipment previews follow independent model overrides and restore separately', () => {
  const prop = rig()
  const originals = prop.equipped()
  assert.deepEqual(
    originals.map((item) => item.name),
    ['Garnet', 'Solstice', 'Tide'],
  )
  const slots = ['prop', 'side', 'melee']
  const imported = slots.map(() => new Group())
  slots.forEach((slot, i) => prop.setCustom(imported[i], slot))
  for (const i of [1, 0, 2]) {
    prop.equipped().forEach((obj, j) => assert.equal(obj, imported[j] ?? originals[j]))
    prop.setCustom(null, slots[i])
    imported[i] = null
    assert.equal(prop.equipped()[i], originals[i])
  }
})
test('blade display follows remaining charges independently of stowed equipment', () => {
  const prop = rig()
  const sky = prop.group.getObjectByName('free pose')
  const blades = sky.getObjectByName('Blade Storm')
  for (const slot of [1, 2, 3]) {
    for (const n of [5, 4, 3, 2, 1, 5]) {
      prop.update(1 / 60, 1, { slot, storm: 1, blades: n, volley: 0 })
      assert.ok(sky.visible && blades.visible)
      assert.equal(blades.children.filter((x) => x.visible).length, n)
      const shown = new Set()
      prop.group.traverseVisible((o) => shown.add(o))
      assert.ok(prop.equipped().every((o) => !shown.has(o)))
    }
    prop.update(1 / 60, 1, { slot, storm: 0, blades: 0, volley: 0 })
    assert.equal(sky.visible, slot === 3)
    const restored = new Set()
    prop.group.traverseVisible((o) => restored.add(o))
    assert.deepEqual(
      prop.equipped().map((o) => restored.has(o)),
      [slot === 1, slot === 2, slot === 3],
    )
  }
})
