import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createViewmodel } from '../src/viewmodel.js'
import { skyHands, castDrop } from '../src/skyKit.js'

function createRig() {
  const previous = globalThis.document
  const context = {
    fillRect() {},
    clearRect() {},
    fillText() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  try {
    const prop = createViewmodel()
    const find = (name) => prop.group.getObjectByName(name)
    return {
      find,
      pose(m, time = 0.4) {
        prop.update(1 / 120, time, m)
        prop.group.updateMatrixWorld(true)
        const visible = new Set()
        prop.group.traverseVisible((node) => {
          visible.add(node)
          assert.ok(node.matrixWorld.elements.every(Number.isFinite))
        })
        return { visible, equipped: prop.equipped().map((item) => visible.has(item)) }
      },
    }
  } finally {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  }
}

test('short casts lower every equipped pose, free both hands, then recover the selected slot', () => {
  const rig = createRig()
  for (const slot of [1, 2, 3]) {
    const expected = [1, 2, 3].map((i) => i === slot)
    for (const castKind of ['cloud', 'lift', 'dash']) {
      for (const p of [0, 0.03, 0.2, 0.31, 0.5, 0.68, 0.85, 1]) {
        const m = { slot, castKind, castProgress: p }
        const { visible, equipped } = rig.pose(m)
        assert.equal(visible.has(rig.find('Wind gestures')), skyHands(m))
        if (p === 0 || p === 1) {
          assert.equal(castDrop(m), 0)
          assert.deepEqual(equipped, expected)
        } else if (p === 0.31 || p === 0.5) {
          assert.equal(castDrop(m), 1)
          assert.ok(visible.has(rig.find('Wind left')) && visible.has(rig.find('Wind right')))
          assert.deepEqual(equipped, [false, false, false])
        }
      }
    }
    const prep = rig.pose({ slot, castKind: 'prime', castProgress: 0.35 })
    assert.deepEqual(prep.equipped, expected)
    assert.ok([...prep.visible].some((o) => o.name === 'Wrist currents'))
  }
})

test('the cloud seed clears at release and directional dash gestures follow the leading hand', () => {
  const rig = createRig()
  const seed = rig.find('Wind seed')
  const cast = (p) => rig.pose({ castKind: 'cloud', castProgress: p })
  assert.ok(cast(0.23).visible.has(seed))
  assert.ok(!cast(0.085 / 0.3).visible.has(seed))
  const right = rig.find('Wind right'),
    left = rig.find('Wind left')
  for (const flipped of [true, false]) {
    rig.pose({ castKind: 'dash', castProgress: 0.43, dashX: 1, dashZ: 0, left: flipped })
    assert.equal(right.position.z < left.position.z, !flipped)
    assert.equal(right.position.y > left.position.y, !flipped)
  }
})

test('fan stays outside the sightline and each release persists after charge consumption', () => {
  const rig = createRig()
  const resting = { slot: 1, storm: 1, summon: 1, blades: 5 }
  const fan = rig.find('Blade Storm'),
    flights = rig.find('Feather releases')
  const v = new Vector3()
  for (const t of [0, 0.55, 0.93, 1.53]) {
    const { visible } = rig.pose(resting, t)
    assert.equal(fan.children.filter((x) => visible.has(x)).length, 5)
    for (const feather of fan.children) {
      feather.traverseVisible((obj) => {
        if (!obj.isMesh || obj.material.transparent) return
        const pos = obj.geometry.attributes.position
        for (let i = 0; i < pos.count; i += 9) {
          v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
          assert.ok(v.z < -0.4 && Math.abs(v.x / v.z) > 0.24 && Math.abs(v.x / v.z) < 0.86)
        }
      })
    }
  }
  for (const n of [1, 2, 3, 4, 5]) {
    for (const volleyAll of [false, true]) {
      const blades = volleyAll ? 0 : n - 1
      const release = {
        ...resting,
        volleyCount: n,
        volleyAll,
        volleySide: n % 2 ? 1 : -1,
        blades,
        storm: blades ? 1 : 0,
        summon: blades ? 1 : 0,
      }
      const before = rig.pose({ ...release, volleyProgress: 0 })
      const launched = flights.children.filter((o) => o.name.startsWith('Flying') && before.visible.has(o))
      assert.equal(launched.length, volleyAll ? n : 1)
      const start = launched.map((o) => o.position.z)
      rig.pose({ ...release, volleyProgress: 0.38 })
      assert.ok(launched.every((o, i) => o.position.z < start[i] - 250))
      const finished = rig.pose({ ...release, volleyProgress: 1 })
      assert.ok(!finished.visible.has(flights))
      assert.equal(finished.equipped[0], blades === 0)
    }
  }
})

test('summon forms the fan in stages, and another skill never stows the active fan', () => {
  const rig = createRig()
  const fan = rig.find('Blade Storm')
  const active = { storm: 1, slot: 3, blades: 5 }
  const count = (motion) => {
    const { visible } = rig.pose({ ...active, ...motion })
    return fan.children.filter((x) => visible.has(x)).length
  }
  const summon = (p) => count({ castKind: 'storm', castProgress: p, summon: p })
  assert.equal(summon(0.14), 0)
  assert.ok(summon(0.22) > 0 && summon(0.22) < 5)
  assert.equal(summon(0.85), 5)
  for (const kind of ['prime', 'cloud', 'lift', 'dash', ''])
    assert.equal(count({ castKind: kind, castProgress: 0.48, summon: 1 }), 5)
})
