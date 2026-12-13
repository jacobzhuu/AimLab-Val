import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createViewmodel } from '../src/viewmodel.js'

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
    const prop = createViewmodel()
    prop.setIvory(1)
    prop.setIvory(0)
    return prop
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

test('all built-in primary poses meet the ADS brackets across screen shapes and leave the center clear', () => {
  const prop = createRig()
  for (const skin of [0, 1, 2]) {
    prop.setIvory(skin)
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
          'skin ' + skin + ', aspect ' + aspect + ', recoil ' + recoil + ', top ' + top,
        )
        assert.equal(prop.group.position.x, 0)
      }
    }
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
