import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Scene, Vector3 } from 'three'
import { advanceTrack, createTrack, projectTrack, startTrack } from '../src/gameplay/actionTrack.js'
import { createMarker } from '../src/viewmodel/marker.js'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'
import { session, advance, beginReload, shoot, switchSlot, devices, refill } from '../src/gameplay/training.js'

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
    return createViewmodel()
  } finally {
    if (!previous) delete globalThis.document
    else globalThis.document = previous
  }
}

test('the primary carrier has one built-in model and only displays the latest import', () => {
  const prop = rig()
  const [original] = prop.equipped()
  const carrier = original.parent
  const builtIns = carrier.children.filter((item) => item.isGroup)
  assert.equal(builtIns.length, 1)
  assert.equal(builtIns[0], original)
  const first = new Group()
  const second = new Group()
  prop.setCustom(first)
  prop.setCustom(second)
  assert.equal(first.parent, null)
  assert.equal(carrier.children.filter((item) => item.visible).length, 1)
  assert.equal(carrier.children.find((item) => item.visible), second)
  prop.setCustom(null)
  assert.equal(second.parent, null)
  assert.equal(prop.equipped()[0], original)
  assert.ok(original.visible)
})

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
  advance(s, devices[1].equip)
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

test('at 1280 by 720 the side slot stays compact, and both grips keep the sightline clear', () => {
  const prop = rig()
  // scene.resize uses a 60 degree vertical FOV at 16:9.
  const focal = 360 / Math.tan(Math.PI / 6)
  const screen = (v) => ({ x: 640 + (v.x * focal) / -v.z, y: 360 - (v.y * focal) / -v.z })
  const tip = new Vector3(0, 0, -429)
  for (const slot of [1, 2, 3]) {
    prop.update(1 / 60, 1, { slot })
    prop.group.updateMatrixWorld(true)
    if (slot === 3) {
      const pair = prop.group.getObjectsByProperty('name', 'Tide')
      assert.equal(pair.length, 2)
      const [left, right] = pair.map((o) => screen(tip.clone().applyMatrix4(o.matrixWorld)))
      assert.ok(left.x < 608 && left.x > 505 && left.y > 399 && left.y < 489)
      assert.ok(right.x > 735 && right.x < 862 && right.y > 596 && right.y < 700)
      continue
    }
    const p = new Vector3()
    let xMin = Infinity,
      xMax = -Infinity,
      yMin = Infinity
    prop.equipped()[slot - 1].traverseVisible((obj) => {
      if (!obj.isMesh) return
      const points = obj.geometry.attributes.position
      for (let i = 0; i < points.count; i++) {
        const { x, y } = screen(p.fromBufferAttribute(points, i).applyMatrix4(obj.matrixWorld))
        if (y > 720 || x > 1280) continue
        yMin = Math.min(y, yMin)
        xMin = Math.min(x, xMin)
        if (y < 568) xMax = Math.max(x, xMax)
      }
    })
    // Top and left frame landmarks measured on the supplied views at 720p.
    const [x, y] = slot === 1 ? [759, 382] : [803, 424]
    assert.ok(Math.abs(xMin - x) < 12, 'slot ' + slot + ' left ' + xMin)
    assert.ok(Math.abs(yMin - y) < 12, 'slot ' + slot + ' top ' + yMin)
    if (slot === 2) assert.ok(Math.abs(xMax - xMin - 170) < 12)
  }
})

test('only the lead blade leaves a heavy wake, and both pendants retain their pitch', () => {
  const model = rig()
  const pair = model.group.getObjectsByProperty('name', 'Tide')
  const tracks = model.group.getObjectsByProperty('name', 'Wake')
  assert.equal(tracks.length, 2)
  const point = new Vector3(),
    reference = new Vector3(),
    origin = new Vector3()
  for (let step = 1; step < 35; step++) {
    const cut = step / 35
    model.update(1 / 60, step / 60, { slot: 3, heavy: true, cut, swing: Math.sin(Math.PI * cut) })
    model.group.updateMatrixWorld(true)
    for (let i = 0; i < 2; i++) {
      const tool = pair[i],
        trail = tracks[i]
      if (i === 0) assert.equal(trail.visible, false)
      else {
        if (step > 1) assert.ok(trail.visible)
        point.fromBufferAttribute(trail.geometry.attributes.position, 1).applyMatrix4(trail.matrixWorld)
        reference.set(0, 0, -429).applyMatrix4(tool.matrixWorld)
        assert.ok(reference.distanceTo(point) < 1e-5)
      }
      const chain = tool.getObjectByName('pendant')
      for (let j = 0; j < chain.count; j++) {
        const m = chain.instanceMatrix.array
        point.fromArray(m, j * 16 + 12)
        if (j) assert.ok(Math.abs(point.distanceTo(origin) - 17.1) < 0.001)
        origin.copy(point)
      }
    }
  }
  model.update(0.02, 1, { slot: 3 })
  assert.ok(tracks.every((t) => !t.visible))
})

test('full inspection keeps the reticle clear through all three speeds, and a cut drops the old trail', () => {
  const model = rig(),
    q = createTrack(),
    m = { slot: 3 }
  const [left, right] = model.group.getObjectsByProperty('name', 'Tide')
  const [still, wake] = model.group.getObjectsByProperty('name', 'Wake')
  const point = new Vector3()
  const dt = 1 / 120
  let time = 0,
    leftmost = 1,
    highest = 0
  const step = () => {
    time += dt
    advanceTrack(q, dt, () => {})
    projectTrack(q, m)
    model.update(dt, time, m)
    model.group.updateMatrixWorld(true)
  }
  for (let tier = 1; tier <= 3; tier++) {
    startTrack(q, 'inspect')
    for (let k = 0; k < 180; k++) {
      step()
      if (time < 0.4) continue
      assert.ok(wake.visible && !still.visible)
      point.set(0, 0, -429).applyMatrix4(left.matrixWorld)
      assert.ok(point.y < -0.22)
      point.set(0, 0, -429).applyMatrix4(right.matrixWorld)
      const x = point.x / -point.z
      leftmost = Math.min(leftmost, x)
      highest = Math.max(highest, point.y)
      assert.ok(x > 0.12 && point.z < -0.65)
    }
  }
  assert.ok(highest > 0.25 && leftmost < 0.23)
  startTrack(q, 'light')
  step()
  assert.ok(!wake.visible)
  for (let i = 0; i < 20; i++) step()
  assert.ok(wake.visible)
})

test('all three strokes keep a broad ribbon at contact, including the reverse sweep', () => {
  const model = rig(),
    q = createTrack(),
    m = { slot: 3 }
  const bands = model.group.getObjectsByProperty('name', 'Wake')
  const blades = model.group.getObjectsByProperty('name', 'Tide')
  let t = 0
  function go(end) {
    while (q.time < end - 1e-8) {
      const delta = Math.min(1 / 120, end - q.time)
      t += delta
      advanceTrack(q, delta, () => {})
      projectTrack(q, m)
      model.update(delta, t, m)
    }
  }
  for (let n = 0; n < 3; n++) {
    const ready = startTrack(q, 'light')
    assert.equal(q.stroke, n)
    go(0.18)
    const i = n === 1 ? 0 : 1
    const band = bands[i]
    assert.ok(band.visible && !bands[1 - i].visible)
    const p = band.geometry.attributes.position
    const span = new Vector3().fromBufferAttribute(p, 0).sub(new Vector3().fromBufferAttribute(p, 1))
    const bladeAxis = new Vector3(0, 0, -1).applyQuaternion(blades[i].quaternion)
    const bladeNormal = span.cross(bladeAxis).length()
    assert.ok(bladeNormal > 95, 'ribbon collapsed at stroke ' + n)
    const uv = band.geometry.attributes.uv
    assert.ok(uv.getY(0) < 0.01)
    assert.ok(uv.getY(band.geometry.drawRange.count / 3) > 0.95)
    go(ready)
  }
})
