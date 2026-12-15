import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { weapons } from '../src/gameplay/arsenal.js'
import { inspectDuration } from '../src/viewmodel/equipMotion.js'
import { frameInspection } from '../src/viewmodel/inspectFraming.js'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'

function rig() {
  const previous = globalThis.document
  const ctx = { fillRect() {}, clearRect() {}, fillText() {}, createRadialGradient: () => ({ addColorStop() {} }) }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  try {
    return createViewmodel()
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

// Project the actual triangles. Opposite corners of a local bounding box
// overestimate the silhouette at the two diagonal inspection angles.
function projectedBounds(model, camera) {
  const bounds = new Box3(), point = new Vector3(), matrix = new Matrix4()
  model.traverseVisible((mesh) => {
    if (!mesh.isMesh) return
    matrix.multiplyMatrices(camera.projectionMatrix, mesh.matrixWorld)
    const position = mesh.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix))
    }
  })
  return bounds
}

test('each shell fits both holds and the intervening turn at the three hand camera aspects', () => {
  const prop = rig()
  const palms = ['Closed lead palm', 'glove'].map((name) => prop.group.getObjectByName(name))
  const palm = new Box3()
  for (const aspect of [16 / 9, 16 / 10, 4 / 3]) {
    const scale = Math.max(1, 1.52 / aspect)
    const fov = 360 / Math.PI * Math.atan(Math.tan(Math.PI / 6) * scale)
    const camera = new PerspectiveCamera(fov, aspect, 0.005, 10)
    for (const { slot, id } of weapons) {
      const samples = slot === 1
        ? [0.173, 0.31, 0.41, 0.468, 0.51, 0.575, 0.68, 0.793, 0.806]
        : [0.18, 0.25, 0.365, 0.427, 0.515, 0.6, 0.68, 0.806]
      for (const inspect of samples) {
        prop.update(0, inspect * inspectDuration[slot], { weaponId: id, slot, inspect }, scale, aspect)
        prop.group.updateMatrixWorld(true)
        const { min, max } = projectedBounds(prop.equipped()[slot - 1], camera)
        const label = id + ' at ' + inspect + ' aspect ' + aspect
        assert.ok(Math.max(-min.x, max.x, -min.y, max.y) < 0.96 && min.z > -1 && max.z < 1, label)
        // Keep the long profiles large enough to read in each orientation.
        if (inspect === 0.31) assert.ok(max.x - min.x > 1.3, label)
        if (inspect === 0.68 && slot === 1) assert.ok(max.y - min.y > 1.35, label)
        for (const hand of palms) assert.ok(palm.setFromObject(hand, true).max.z < -0.3, label)
      }
    }
  }
})

test('framing changes continuously, leaves the authored rotation intact and drops out on reload', () => {
  const group = new Group()
  group.rotation.set(0.4, 0.7, 1.1, 'YXZ')
  const original = group.quaternion.clone(), previous = new Vector3()
  for (const [slot, length] of [[1, 1302], [1, 665], [2, 480]]) {
    for (let i = 0; i <= 360; i++) {
      group.position.setScalar(0)
      frameInspection(group, { slot, inspect: i / 360 }, { length })
      assert.ok(previous.distanceTo(group.position) < 0.022)
      previous.copy(group.position)
    }
    assert.equal(group.position.lengthSq(), 0)
    frameInspection(group, { slot, inspect: 0.31, reload: 0.01 }, { length })
    assert.equal(group.position.lengthSq(), 0)
    assert.ok(group.quaternion.equals(original))
  }
})
