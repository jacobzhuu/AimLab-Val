import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'

function makeRig() {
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
const camera = new PerspectiveCamera(60, 16/9, .005, 10)
const prop = makeRig()

test('the entire settled orbit stays on screen and off the crosshair at 16:9', () => {
  const right = prop.equipped()[2], point = new Vector3(), wrist = new Vector3()
  const palm = prop.group.getObjectByName('Reverse grip')
  let above = 0
  for (let i = 0; i < 240; i++) {
    prop.update(1 / 720, i / 720, {slot: 3, tideClip: 'inspect', tidePhase: 1, tideTurns: i / 240, tideRate: 3})
    prop.group.updateMatrixWorld(true)
    point.set(0, 0, -429).applyMatrix4(right.matrixWorld).project(camera)
    assert.ok(point.x > .11 && point.x < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1, 'phase ' + i)
    if (point.y > palm.getWorldPosition(wrist).project(camera).y) above++
  }
  assert.ok(above >= 144)
})

test('the support sleeve clears the long axis through both turns of the primary display', () => {
  const sleeve = prop.group.getObjectByName('support wrist').getObjectByName('sleeve')
  const start = new Vector3(), axis = new Vector3()
  for (let frame = 0; frame <= 216; frame++) {
    prop.update(1/60, frame/60, {slot: 1, inspect: frame/216})
    prop.group.updateMatrixWorld(true)
    prop.group.worldToLocal(sleeve.localToWorld(start.set(0, 0, 0)))
    prop.group.worldToLocal(sleeve.localToWorld(axis.set(0, 0, 500)))
    axis.sub(start)
    // Closest point between the sleeve centreline and the local Z axis.
    const t = -(start.x * axis.x + start.y * axis.y) / Math.max(1e-9, axis.x ** 2 + axis.y ** 2)
    start.addScaledVector(axis, Math.max(0, Math.min(1, t)))
    assert.ok(Math.hypot(start.x, start.y) > 161, 'frame ' + frame)
  }
})

test('primary display spans the frame and secondary opens to the right, including mirrored paths', () => {
  const pt = new Vector3()
  for (const [slot, inspect, z, x0, x1, y0, y1] of [
    [1, .31, -970, -.06, .09, .32, .53],
    [1, .68, -970, .15, .39, -.13, .15],
    [2, .25, -364, .55, .68, .44, .6],
  ]) {
    prop.update(0, 1, {slot, inspect})
    prop.group.updateMatrixWorld(true)
    pt.set(0, 0, z).applyMatrix4(prop.equipped()[slot - 1].matrixWorld).project(camera)
    const x = (pt.x + 1) / 2, y = (1 - pt.y) / 2
    assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1, JSON.stringify({slot, inspect, x, y}))
    const mirrorX = (1 - pt.x) / 2
    assert.ok(mirrorX >= 1 - x1 && mirrorX <= 1 - x0)
  }
})
