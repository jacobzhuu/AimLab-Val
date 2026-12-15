import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'
import { byId, weapons } from '../src/gameplay/arsenal.js'

function createRig() {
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
    if (previous) globalThis.document = previous
    else delete globalThis.document
  }
}

// Project the actual visible vertices rather than reusing the pose constants.
function nearestEdge(model, camera) {
  const p = new Vector3()
  let top = Infinity
  model.traverseVisible((obj) => {
    if (!obj.isMesh) return
    const points = obj.geometry.attributes.position
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i).applyMatrix4(obj.matrixWorld).project(camera)
      if (p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= 1) top = Math.min(top, -p.y / 2)
    }
  })
  return top
}

test('the built-in primary pose meets the ADS brackets across screen shapes and leaves the center clear', () => {
  const prop = createRig()
  for (const aspect of [21 / 9, 16 / 10, 4 / 3, 9 / 16]) {
    const scale = Math.min(1.7, Math.max(1, 1.52 / aspect))
    const fov = (360 / Math.PI) * Math.atan(Math.tan(Math.PI / 6) * scale)
    const camera = new PerspectiveCamera(fov, aspect, 0.005, 10)
    for (const recoil of [0, 1]) {
      const motion = { ads: 1, moving: 1, swayX: 1, swayY: -1, strafe: 1, airborne: 1, land: 0.8, recoil }
      prop.update(1 / 60, 1, motion, scale)
      prop.group.updateMatrixWorld(true)
      const top = nearestEdge(prop.group, camera)
      assert.ok(
        recoil ? top > 0.062 && top < 0.079 : Math.abs(top - 0.074) < 0.001,
        'aspect ' + aspect + ', recoil ' + recoil + ', top ' + top,
      )
      assert.equal(prop.group.position.x, 0)
    }
  }
})

test('the Sheriff lifts late while the Bandit moves back immediately and settles early', () => {
  const prop = createRig()
  const camera = new PerspectiveCamera(60, 16 / 9, 0.005, 10)
  // Track a fixed foreground landmark on each model in fractions of the viewport.
  function displacement(weaponId, y, z) {
    const point = (shotAge) => {
      prop.update(1 / 60, 0, { slot: 2, weaponId, shotAge })
      prop.group.updateMatrixWorld(true)
      const model = prop.equipped()[1].children[0]
      return new Vector3(0, y, z).applyMatrix4(model.matrixWorld).project(camera)
    }
    const base = point(Infinity)
    return (age) => point(age).sub(base).multiplyScalar(0.5)
  }
  const tip = displacement('sheriff', 78, -357)
  assert.ok(Math.abs(tip(0.033).y) < 0.025)
  for (const age of [0.067, 0.083, 0.1]) {
    assert.ok(Math.abs(tip(age).y - 0.219) < 0.015)
    assert.ok(Math.abs(tip(age).x - 0.025) < 0.01)
  }
  assert.ok(tip(0.3).y < 0 && tip(0.37).length() < 1e-8)
  const back = displacement('bandit', 68, 42)
  assert.ok(Math.abs(back(0.017).x - 0.079) < 0.015)
  assert.ok(Math.abs(back(0.017).y + 0.092) < 0.02)
  assert.ok(back(0.1).x < 0 && back(0.2).length() < 1e-8)
})

test('the five primary rigs hit distinct projected landmarks in their first movement', () => {
  const prop = createRig()
  const camera = new PerspectiveCamera(60, 16 / 9, 0.005, 10)
  for (const [weaponId, y, z, age, dx, dy] of [
    // Centre of the raised rear glass, in model space. The recorded screen
    // displacements at 1920 x 1080 are independent of the authored height.
    ['marshal', 168, 18, 0.038, 378, 79],
    ['outlaw', 153, 43, 0.039, 247, 69],
    ['operator', 0, -1302, 0.183, 180, -219],
    ['ares', 112, -76, 0.1, 126, 45],
    ['odin', 126, 24, 0.1, 116, 65],
  ]) {
    const project = (shotAge) => {
      prop.update(1 / 60, 0, { slot: 1, weaponId, shotAge })
      prop.group.updateMatrixWorld(true)
      return new Vector3(0, y, z).applyMatrix4(prop.equipped()[0].matrixWorld).project(camera)
    }
    const rest = project(Infinity)
    const delta = project(age).sub(rest)
    assert.ok(Math.abs(delta.x * 960 - dx) < 12, weaponId + ' horizontal ' + delta.x * 960)
    assert.ok(Math.abs(-delta.y * 540 - dy) < 12, weaponId + ' vertical ' + -delta.y * 540)
  }
})

test('ground travel drives cadence at any frame rate and a stop clears lateral motion', () => {
  function travel(fps) {
    const prop = createRig()
    for (let i = 1; i <= fps; i++) {
      prop.update(1 / fps, i / fps, { moving: 1, strafe: 1, stride: 4.4 / fps })
    }
    return prop
  }
  const slow = travel(30)
  const fast = travel(144)
  assert.ok(slow.group.position.distanceTo(fast.group.position) < 1e-9)
  assert.ok(Math.abs(slow.group.rotation.z - fast.group.rotation.z) < 1e-9)
  slow.update(1 / 60, 1, { moving: 0, strafe: 0 })
  const neutral = slow.group.position.clone()
  fast.update(1 / 60, 1, { moving: 0, strafe: 0, land: 0.75 })
  assert.ok(fast.group.position.y < neutral.y - 0.01)
  fast.update(1 / 60, 1, { moving: 0, strafe: 0, land: 0 })
  assert.ok(fast.group.position.distanceTo(neutral) < 1e-9)
})

test('secondary and melee cannot inherit a fading primary ADS transform', () => {
  const prop = createRig()
  for (const slot of [2, 3]) {
    prop.update(1 / 60, 1, { slot })
    const initial = prop.group.position.clone()
    prop.update(1 / 60, 1, { slot, ads: 0.95 })
    assert.ok(prop.group.position.distanceTo(initial) < 1e-9)
  }
})

// Measure image-space displacement at two depths. Simulated input, a fixed
// camera and a frozen idle phase isolate the motion of the prop itself.
test('primary flash dips immediately, travels diagonally on a repeat and settles without drift', () => {
  const prop = createRig()
  const camera = new PerspectiveCamera(60, 16 / 9, 0.005, 10)
  const sample = (shotAge, shotGap = Infinity, shotLean = 0, fps = 60) => {
    prop.update(1 / fps, 0, { shotAge, shotGap, shotLean })
    prop.group.updateMatrixWorld(true)
    const project = (x, y, z) => {
      const p = new Vector3(x, y, z).applyMatrix4(prop.group.matrixWorld).project(camera)
      return [640 * p.x, -360 * p.y]
    }
    return [...project(0, 0, -660), ...project(-70, 25, 206)]
  }
  const rest = sample(Infinity)
  const offset = (...args) => sample(...args).map((v, i) => v - rest[i])
  const initial = offset(0.015)
  assert.ok(initial[1] > 4 && initial[1] < 8)
  assert.ok(initial[3] > 9 && initial[3] < 16)
  const tap = offset(0.067)
  const gap = 1 / 9.75
  const follow = offset(0.067, gap)
  assert.ok(tap[2] > initial[2] && tap[2] < 22)
  assert.ok(follow[2] > 48 && follow[2] < 65)
  assert.ok(follow[3] > 19 && follow[3] < 35)
  assert.ok(follow[0] < follow[2] * 0.46 && follow[1] < follow[3] * 0.5)
  assert.ok(offset(0.067, gap, -1)[0] < offset(0.067, gap, 1)[0])
  assert.ok(Math.abs(offset(0.205, gap)[2]) < 2 && offset(0.205, gap)[3] > 8)
  assert.deepEqual(sample(0.315, gap, -1), rest)
  assert.deepEqual(sample(0.067, 0.35), sample(0.067))
  for (const fps of [30, 60, 120, 144, 240]) assert.deepEqual(offset(0.067, gap, 0, fps), follow)
})

test('a timed primary impulse preserves scoped centering and does not move other slots', () => {
  const prop = createRig()
  const camera = new PerspectiveCamera(60, 16 / 9, 0.005, 10)
  const impulse = { recoil: 1, shotAge: 0.014, shotGap: 0.103, shotLean: -1 }
  for (const shotAge of [0, 0.015, 0.067, 0.18, 0.3]) {
    prop.update(1 / 60, 0, { ...impulse, ads: 1, shotAge })
    prop.group.updateMatrixWorld(true)
    assert.equal(prop.group.position.x, 0)
    assert.equal(prop.group.rotation.y, 0)
    assert.equal(prop.group.rotation.z, 0)
    const top = nearestEdge(prop.group, camera)
    assert.ok(top > 0.065 && top < 0.078, 'scope clearance ' + top)
  }
  for (const slot of [2, 3]) {
    prop.update(1 / 60, 0, { slot, recoil: 1 })
    const base = prop.group.position.clone()
    const rotation = prop.group.quaternion.clone()
    prop.update(1 / 60, 0, { slot, ...impulse })
    assert.ok(prop.group.position.equals(base))
    assert.ok(prop.group.quaternion.equals(rotation))
  }
})

test('draw, ready, inspection and zoom use the same meshes and finishes in both slots', () => {
  const prop = createRig()
  for (const slot of [1, 2]) {
    const model = prop.equipped()[slot - 1]
    const parts = []
    model.traverse((node) => {
      if (node.isMesh) parts.push([node, node.geometry, node.material])
    })
    assert.ok(parts.length > 0)
    for (const equipAge of [0.12, 0.28, 0.47, 0.61, 0.78, 0.95, Infinity]) {
      for (const extra of [{}, { inspect: 0.4 }, { ads: 1 }]) {
        prop.update(1 / 60, 1.25, { slot, equipAge, ...extra })
        assert.equal(prop.equipped()[slot - 1], model)
        for (const [mesh, geometry, material] of parts) {
          assert.equal(mesh.geometry, geometry)
          assert.equal(mesh.material, material)
        }
      }
    }
  }
})

// Compare deltas so different idle positions or mesh dimensions alone cannot
// give two models distinct signatures. Freeze breathing and foot travel.
test('each timed hand pose has a distinct response, independent of frame rate and skin', () => {
  const prop = createRig()
  function sample(w, ads, shotAge, fps = 60, legacySkin = false, shotAlternate = false) {
    prop.update(1 / fps, 0, {
      slot: w.slot, weaponId: w.id, shotAge, shotAlternate, ads, legacySkin,
      shotGap: 1 / (w.burstRate || w.rate), shotLean: 0.4,
    })
    return [...prop.group.position.toArray(), ...prop.group.rotation.toArray().slice(0, 3)]
  }
  for (const ads of [0, 1]) {
    const signatures = new Set()
    const options = weapons.filter((w) => !ads || w.zoom > 1)
    for (const w of options) {
      const rest = sample(w, ads, Infinity)
      const signature = []
      for (const t of [0.013, 0.062, 0.152, 0.27]) {
        const actual = sample(w, ads, t, 30)
        assert.deepEqual(actual, sample(w, ads, t, 240), w.id)
        if (ads) {
          assert.equal(actual[0], 0)
          assert.equal(actual[4], 0)
          assert.equal(actual[5], 0)
        }
        const delta = actual.map((x, i) => x - rest[i])
        signature.push(...delta.map((x) => Math.round(x * 10000)))
        if (w.id === 'vandal' || w.id === 'classic') {
          const base = sample(w, ads, Infinity, 60, true)
          const skin = sample(w, ads, t, 60, true)
          for (const [i, x] of delta.entries()) assert.ok(Math.abs(skin[i] - base[i] - x) < 1e-9, w.id)
        }
      }
      assert.ok(signature.some(Boolean), w.id)
      signatures.add(signature.join('/'))
      // The longer recovery still moves in the second half of its own cycle.
    if (w.id === 'operator' && !ads) assert.notDeepEqual(sample(w, ads, 1), rest)
    assert.deepEqual(sample(w, ads, Math.max(1, 1 / w.rate)), rest, w.id)
    }
    assert.equal(signatures.size, options.length)
  }
  const classic = byId.classic
  const rest = sample(classic, 0, Infinity)
  assert.deepEqual(sample(classic, 0, 0.24), rest)
  assert.notDeepEqual(sample(classic, 0, 0.24, 60, false, true), rest)
  assert.deepEqual(sample(classic, 0, 0.5, 60, false, true), rest)
})

test('repeated timed zoom poses and flashes leave the centre clear in landscape and portrait', () => {
  const prop = createRig()
  for (const aspect of [16 / 9, 9 / 16]) {
    const scale = Math.min(1.7, Math.max(1, 1.52 / aspect))
    const fov = (360 / Math.PI) * Math.atan(Math.tan(Math.PI / 6) * scale)
    const camera = new PerspectiveCamera(fov, aspect, 0.005, 10)
    for (const w of weapons.filter((w) => w.zoom > 1)) {
      prop.fire()
      for (const shotAge of [0.01, 0.061, 0.115, 0.23]) {
        const frame = {
          slot: 1, weaponId: w.id, shotAge, shotGap: 1 / (w.burstRate || w.adsRate),
          shotLean: -1, ads: 1, moving: 1, swayX: 1, swayY: -1,
        }
        prop.update(1 / 60, 0, frame, scale)
        prop.group.updateMatrixWorld(true)
        const clearance = nearestEdge(prop.group, camera)
        assert.ok(clearance > 0.05, w.id + ' clearance ' + clearance)
      }
    }
  }
})
